import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { uploadVideoToR2, deleteVideoFromR2, isR2Configured } from '../services/r2.service.js';

// Setup storage with 100 MB limit
const uploadDir = path.join(process.cwd(), 'uploads/videos');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.mp4';
    const cleanBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .substring(0, 50);
    const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    cb(null, `${cleanBase}_${uniqueSuffix}${ext}`);
  },
});

export const videoUploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB max per video
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('video/') || /\.(mp4|mkv|webm|mov|avi)$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid format. Only video files (MP4, WebM, MOV, MKV) up to 100MB are supported.'));
    }
  },
});

/**
 * CREATOR: Upload video lessons in bulk or single (limited to 100MB per file).
 */
export async function uploadCourseVideos(req: AuthenticatedRequest, res: Response) {
  try {
    const merchantProfileId = req.user?.merchantProfileId;
    if (!merchantProfileId) {
      return res.status(403).json({ error: 'Creator profile required to upload course content.' });
    }

    const productId = req.params.productId as string;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, merchantId: true, title: true, type: true },
    });

    if (!product || product.merchantId !== merchantProfileId) {
      return res.status(404).json({ error: 'Product not found or access unauthorized.' });
    }

    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No video files uploaded.' });
    }

    // Determine starting orderIndex
    const lastLesson = await prisma.courseLesson.findFirst({
      where: { productId },
      orderBy: { orderIndex: 'desc' },
      select: { orderIndex: true },
    });
    let currentOrder = (lastLesson?.orderIndex ?? -1) + 1;

    // Optional titles sent as JSON array in body
    let titles: string[] = [];
    if (req.body.titles) {
      try {
        titles = typeof req.body.titles === 'string' ? JSON.parse(req.body.titles) : req.body.titles;
      } catch {
        titles = [];
      }
    }

    const createdLessons = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const ext = path.extname(file.originalname);
      const rawName = path.basename(file.originalname, ext).replace(/[_-]/g, ' ');
      const title = titles[i]?.trim() || rawName || `Lesson ${currentOrder + 1}`;
      let videoUrl = `/uploads/videos/${file.filename}`;
      let storageProvider = 'LOCAL';

      // Upload to Cloudflare R2 if configured in environment
      if (isR2Configured) {
        try {
          const r2Result = await uploadVideoToR2({
            filename: file.filename,
            filePath: file.path,
            contentType: file.mimetype || 'video/mp4',
          });
          videoUrl = r2Result.url;
          storageProvider = 'CLOUDFLARE_R2';

          // Clean up local temp file after R2 upload
          if (fs.existsSync(file.path)) {
            try {
              fs.unlinkSync(file.path);
            } catch {}
          }
        } catch (r2Err: any) {
          console.warn('[Cloudflare R2] Upload error, falling back to local server storage:', r2Err.message);
          videoUrl = `/uploads/videos/${file.filename}`;
          storageProvider = 'LOCAL_FALLBACK';
        }
      }

      const lesson = await prisma.courseLesson.create({
        data: {
          productId,
          title,
          description: `Video lesson: ${title}`,
          videoUrl,
          duration: 300, // Baseline duration in seconds; client updates on playback
          orderIndex: currentOrder++,
          sizeBytes: BigInt(file.size),
        },
      });

      createdLessons.push({
        id: lesson.id,
        productId: lesson.productId,
        title: lesson.title,
        description: lesson.description,
        videoUrl: lesson.videoUrl,
        duration: lesson.duration,
        orderIndex: lesson.orderIndex,
        sizeBytes: Number(lesson.sizeBytes),
        storageProvider,
        createdAt: lesson.createdAt,
      });
    }

    return res.json({
      success: true,
      message: `Successfully uploaded ${createdLessons.length} video lesson(s) (Storage: ${isR2Configured ? 'Cloudflare R2' : 'Local Storage'}).`,
      storageProvider: isR2Configured ? 'CLOUDFLARE_R2' : 'LOCAL',
      lessons: createdLessons,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * CREATOR: Get full course curriculum (lessons and quizzes).
 */
export async function getCourseCurriculum(req: AuthenticatedRequest, res: Response) {
  try {
    const productId = req.params.productId as string;
    const lessons = await prisma.courseLesson.findMany({
      where: { productId },
      orderBy: { orderIndex: 'asc' },
      include: {
        quizzes: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    const quizzes = await prisma.courseQuiz.findMany({
      where: { productId },
      orderBy: { orderIndex: 'asc' },
    });

    return res.json({
      success: true,
      isR2Configured,
      lessons: lessons.map((l: any) => ({
        ...l,
        sizeBytes: l.sizeBytes ? Number(l.sizeBytes) : null,
      })),
      quizzes,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * CREATOR: Add lesson manually.
 */
export async function createCourseLesson(req: AuthenticatedRequest, res: Response) {
  try {
    const merchantProfileId = req.user?.merchantProfileId;
    const productId = req.params.productId as string;
    const { title, description, videoUrl, duration } = req.body;

    if (!title || !videoUrl) {
      return res.status(400).json({ error: 'Title and videoUrl are required.' });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { merchantId: true },
    });
    if (!product || product.merchantId !== merchantProfileId) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    const lastLesson = await prisma.courseLesson.findFirst({
      where: { productId },
      orderBy: { orderIndex: 'desc' },
      select: { orderIndex: true },
    });
    const orderIndex = (lastLesson?.orderIndex ?? -1) + 1;

    const lesson = await prisma.courseLesson.create({
      data: {
        productId,
        title,
        description,
        videoUrl,
        duration: duration ? Number(duration) : 0,
        orderIndex,
      },
    });

    return res.json({ success: true, lesson });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

export async function updateCourseLesson(req: AuthenticatedRequest, res: Response) {
  try {
    const merchantProfileId = req.user?.merchantProfileId;
    const productId = req.params.productId as string;
    const lessonId = req.params.lessonId as string;
    const { title, description, videoUrl, duration, orderIndex } = req.body;

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { merchantId: true },
    });
    if (!product || product.merchantId !== merchantProfileId) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    const updated = await prisma.courseLesson.update({
      where: { id: lessonId },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(videoUrl !== undefined ? { videoUrl } : {}),
        ...(duration !== undefined ? { duration: Number(duration) } : {}),
        ...(orderIndex !== undefined ? { orderIndex: Number(orderIndex) } : {}),
      },
    });

    return res.json({ success: true, lesson: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

export async function deleteCourseLesson(req: AuthenticatedRequest, res: Response) {
  try {
    const merchantProfileId = req.user?.merchantProfileId;
    const productId = req.params.productId as string;
    const lessonId = req.params.lessonId as string;

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { merchantId: true },
    });
    if (!product || product.merchantId !== merchantProfileId) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    const lesson = await prisma.courseLesson.findUnique({
      where: { id: lessonId },
    });

    if (lesson) {
      if (lesson.videoUrl.startsWith('/uploads/videos/')) {
        const filePath = path.join(process.cwd(), lesson.videoUrl);
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (e) {
            console.warn('Could not delete local video file:', e);
          }
        }
      } else if (isR2Configured && (lesson.videoUrl.includes('r2.cloudflarestorage.com') || lesson.videoUrl.includes('courses/videos/'))) {
        await deleteVideoFromR2(lesson.videoUrl);
      }
      await prisma.courseLesson.delete({ where: { id: lessonId } });
    }

    return res.json({ success: true, message: 'Lesson deleted.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

export async function reorderCourseLessons(req: AuthenticatedRequest, res: Response) {
  try {
    const merchantProfileId = req.user?.merchantProfileId;
    const productId = req.params.productId as string;
    const { lessonIds } = req.body;

    if (!Array.isArray(lessonIds)) {
      return res.status(400).json({ error: 'lessonIds array is required.' });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { merchantId: true },
    });
    if (!product || product.merchantId !== merchantProfileId) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    await prisma.$transaction(
      lessonIds.map((id: string, index: number) =>
        prisma.courseLesson.update({
          where: { id },
          data: { orderIndex: index },
        })
      )
    );

    return res.json({ success: true, message: 'Playlist order saved.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * CREATOR: Quizzes & Tests Management
 */
export async function createCourseQuiz(req: AuthenticatedRequest, res: Response) {
  try {
    const merchantProfileId = req.user?.merchantProfileId;
    const productId = req.params.productId as string;
    const { title, description, lessonId, passingScorePercent, questions } = req.body;

    if (!title || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'Title and at least one question are required.' });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { merchantId: true },
    });
    if (!product || product.merchantId !== merchantProfileId) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    const lastQuiz = await prisma.courseQuiz.findFirst({
      where: { productId },
      orderBy: { orderIndex: 'desc' },
      select: { orderIndex: true },
    });
    const orderIndex = (lastQuiz?.orderIndex ?? -1) + 1;

    const quiz = await prisma.courseQuiz.create({
      data: {
        productId,
        lessonId: lessonId || null,
        title,
        description,
        passingScorePercent: passingScorePercent ? Number(passingScorePercent) : 80,
        orderIndex,
        questions,
      },
    });

    return res.json({ success: true, quiz });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

export async function updateCourseQuiz(req: AuthenticatedRequest, res: Response) {
  try {
    const merchantProfileId = req.user?.merchantProfileId;
    const productId = req.params.productId as string;
    const quizId = req.params.quizId as string;
    const { title, description, lessonId, passingScorePercent, questions } = req.body;

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { merchantId: true },
    });
    if (!product || product.merchantId !== merchantProfileId) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    const updated = await prisma.courseQuiz.update({
      where: { id: quizId },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(lessonId !== undefined ? { lessonId: lessonId || null } : {}),
        ...(passingScorePercent !== undefined ? { passingScorePercent: Number(passingScorePercent) } : {}),
        ...(questions !== undefined ? { questions } : {}),
      },
    });

    return res.json({ success: true, quiz: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

export async function deleteCourseQuiz(req: AuthenticatedRequest, res: Response) {
  try {
    const merchantProfileId = req.user?.merchantProfileId;
    const productId = req.params.productId as string;
    const quizId = req.params.quizId as string;

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { merchantId: true },
    });
    if (!product || product.merchantId !== merchantProfileId) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    await prisma.courseQuiz.delete({ where: { id: quizId } });
    return res.json({ success: true, message: 'Quiz deleted.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * STUDENT / BUYER: Get learning portal, video playlist, watch tracking & quiz progress.
 * Strictly gated: user must have bought the course (UserAccess record).
 */
export async function getStudentCoursePlayer(req: AuthenticatedRequest, res: Response) {
  try {
    const buyerUserId = req.user!.id;
    let buyer = await prisma.buyerProfile.findUnique({
      where: { userId: buyerUserId },
    });

    if (!buyer) {
      buyer = await prisma.buyerProfile.create({ data: { userId: buyerUserId } });
    }

    const productId = req.params.productId as string;

    // Check entitlement / UserAccess
    const access = await prisma.userAccess.findUnique({
      where: {
        buyerId_productId: {
          buyerId: buyer.id,
          productId,
        },
      },
    });

    if (!access) {
      return res.status(403).json({
        error: 'Access denied. You must purchase this course to access the video lessons and certification.',
        isPurchased: false,
      });
    }

    // Fetch product, lessons, quizzes
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        merchant: { select: { storeName: true } },
        lessons: {
          orderBy: { orderIndex: 'asc' },
        },
        quizzes: {
          orderBy: { orderIndex: 'asc' },
        },
        certificates: {
          where: { buyerId: buyer.id },
        },
      },
    });

    if (!product) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    // Fetch student watch progress
    const watchProgress = await prisma.videoWatchProgress.findMany({
      where: {
        buyerId: buyer.id,
        productId,
      },
    });

    // Fetch student quiz submissions
    const quizSubmissions = await prisma.quizSubmission.findMany({
      where: {
        buyerId: buyer.id,
        quiz: { productId },
      },
      orderBy: { submittedAt: 'desc' },
    });

    // Calculate completion metrics
    const totalVideos = product.lessons.length;
    const completedVideos = watchProgress.filter((p: any) => p.isCompleted).length;
    const totalQuizzes = product.quizzes.length;
    const passedQuizzes = product.quizzes.filter((q: any) =>
      quizSubmissions.some((s: any) => s.quizId === q.id && s.passed)
    ).length;

    const allVideosCompleted = totalVideos > 0 && completedVideos === totalVideos;
    const allQuizzesPassed = totalQuizzes === 0 || passedQuizzes === totalQuizzes;
    const isEligibleForCertificate = allVideosCompleted && allQuizzesPassed;
    const overallProgressPercent = totalVideos > 0 ? Math.round((completedVideos / totalVideos) * 100) : 0;

    return res.json({
      success: true,
      course: {
        id: product.id,
        title: product.title,
        description: product.description,
        category: product.category,
        merchantName: product.merchant.storeName,
        grantedAt: access.grantedAt,
      },
      lessons: product.lessons.map((l: any) => {
        const prog = watchProgress.find((p: any) => p.lessonId === l.id);
        return {
          id: l.id,
          title: l.title,
          description: l.description,
          videoUrl: l.videoUrl,
          duration: l.duration,
          orderIndex: l.orderIndex,
          sizeBytes: l.sizeBytes ? Number(l.sizeBytes) : null,
          progress: prog
            ? {
                lastWatchedPosition: prog.lastWatchedPosition,
                maxWatchedPosition: prog.maxWatchedPosition,
                watchPercent: prog.watchPercent,
                isCompleted: prog.isCompleted,
                completedAt: prog.completedAt,
              }
            : {
                lastWatchedPosition: 0,
                maxWatchedPosition: 0,
                watchPercent: 0,
                isCompleted: false,
                completedAt: null,
              },
        };
      }),
      quizzes: product.quizzes.map((q: any) => {
        const subs = quizSubmissions.filter((s: any) => s.quizId === q.id);
        const bestPassed = subs.find((s: any) => s.passed);
        const latestSub = subs[0];
        return {
          id: q.id,
          lessonId: q.lessonId,
          title: q.title,
          description: q.description,
          passingScorePercent: q.passingScorePercent,
          orderIndex: q.orderIndex,
          questionsCount: Array.isArray(q.questions) ? (q.questions as any[]).length : 0,
          questions: q.questions,
          passed: Boolean(bestPassed),
          bestScore: bestPassed ? bestPassed.scorePercent : latestSub ? latestSub.scorePercent : null,
          attemptsCount: subs.length,
        };
      }),
      metrics: {
        totalVideos,
        completedVideos,
        totalQuizzes,
        passedQuizzes,
        overallProgressPercent,
        isEligibleForCertificate,
      },
      certificate: product.certificates[0] || null,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * STUDENT / BUYER: Record real-time video playback watch position and timestamp.
 * Strictly completes ONLY when watch percentage reaches 90% or higher!
 */
export async function updateVideoProgress(req: AuthenticatedRequest, res: Response) {
  try {
    const buyerUserId = req.user!.id;
    let buyer = await prisma.buyerProfile.findUnique({
      where: { userId: buyerUserId },
    });

    if (!buyer) {
      buyer = await prisma.buyerProfile.create({ data: { userId: buyerUserId } });
    }

    const productId = req.params.productId as string;
    const { lessonId, position, duration } = req.body;

    if (!lessonId) {
      return res.status(400).json({ error: 'lessonId is required.' });
    }

    // Verify access
    const access = await prisma.userAccess.findUnique({
      where: {
        buyerId_productId: {
          buyerId: buyer.id,
          productId,
        },
      },
    });

    if (!access) {
      return res.status(403).json({ error: 'Access denied. You must own this course.' });
    }

    const pos = Math.max(0, Number(position) || 0);
    const dur = Math.max(1, Number(duration) || 1);
    const watchPercent = Math.min(100, Math.round((pos / dur) * 100));

    // Must be watched at least 90% to mark completed
    const meets90Percent = watchPercent >= 90;

    const existing = await prisma.videoWatchProgress.findUnique({
      where: {
        buyerId_lessonId: {
          buyerId: buyer.id,
          lessonId,
        },
      },
    });

    const isCompleted = existing?.isCompleted ? true : meets90Percent;
    const completedAt = isCompleted ? (existing?.completedAt || new Date()) : null;
    const maxWatchedPosition = Math.max(existing?.maxWatchedPosition || 0, pos);

    const progress = await prisma.videoWatchProgress.upsert({
      where: {
        buyerId_lessonId: {
          buyerId: buyer.id,
          lessonId,
        },
      },
      create: {
        buyerId: buyer.id,
        lessonId,
        productId,
        lastWatchedPosition: pos,
        maxWatchedPosition: pos,
        duration: dur,
        watchPercent,
        isCompleted,
        completedAt,
      },
      update: {
        lastWatchedPosition: pos,
        maxWatchedPosition,
        duration: dur,
        watchPercent: Math.max(existing?.watchPercent || 0, watchPercent),
        isCompleted,
        completedAt,
      },
    });

    // Return new metrics
    const totalLessons = await prisma.courseLesson.count({ where: { productId } });
    const completedCount = await prisma.videoWatchProgress.count({
      where: { buyerId: buyer.id, productId, isCompleted: true },
    });

    return res.json({
      success: true,
      progress,
      isCompletedNow: meets90Percent && !existing?.isCompleted,
      completedVideos: completedCount,
      totalVideos: totalLessons,
      overallProgressPercent: totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * STUDENT / BUYER: Submit quiz answers and grade automatically.
 */
export async function submitQuiz(req: AuthenticatedRequest, res: Response) {
  try {
    const buyerUserId = req.user!.id;
    let buyer = await prisma.buyerProfile.findUnique({
      where: { userId: buyerUserId },
    });

    if (!buyer) {
      buyer = await prisma.buyerProfile.create({ data: { userId: buyerUserId } });
    }

    const productId = req.params.productId as string;
    const quizId = req.params.quizId as string;
    const { answers } = req.body;

    if (!answers || typeof answers !== 'object') {
      return res.status(400).json({ error: 'Answers payload is required.' });
    }

    // Verify access
    const access = await prisma.userAccess.findUnique({
      where: {
        buyerId_productId: {
          buyerId: buyer.id,
          productId,
        },
      },
    });

    if (!access) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const quiz = await prisma.courseQuiz.findUnique({
      where: { id: quizId },
    });

    if (!quiz || quiz.productId !== productId) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const questions = quiz.questions as any[];
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'Quiz has no questions configured.' });
    }

    let correctCount = 0;
    const questionResults: any[] = [];

    questions.forEach((q, index) => {
      const qId = q.id || `q_${index}`;
      const selectedIndex = answers[qId];
      const isCorrect = Number(selectedIndex) === Number(q.correctOptionIndex);
      if (isCorrect) correctCount++;

      questionResults.push({
        id: qId,
        question: q.question,
        selectedOptionIndex: selectedIndex,
        correctOptionIndex: q.correctOptionIndex,
        isCorrect,
        explanation: q.explanation || null,
      });
    });

    const scorePercent = Math.round((correctCount / questions.length) * 100);
    const passed = scorePercent >= quiz.passingScorePercent;

    const submission = await prisma.quizSubmission.create({
      data: {
        buyerId: buyer.id,
        quizId,
        scorePercent,
        passed,
        answers,
      },
    });

    return res.json({
      success: true,
      submissionId: submission.id,
      scorePercent,
      passingScorePercent: quiz.passingScorePercent,
      passed,
      correctCount,
      totalQuestions: questions.length,
      questionResults,
      message: passed
        ? `Passed with ${scorePercent}% (Passing requirement: ${quiz.passingScorePercent}%).`
        : `Score: ${scorePercent}%. You need at least ${quiz.passingScorePercent}% to pass this test. Review and try again.`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * STUDENT / BUYER: Claim and issue official course certificate.
 * Strictly verifies that:
 * 1. All videos in the course are watched to at least 90%.
 * 2. All tests / quizzes in the course are passed.
 */
export async function issueCertificate(req: AuthenticatedRequest, res: Response) {
  try {
    const buyerUserId = req.user!.id;
    let buyer = await prisma.buyerProfile.findUnique({
      where: { userId: buyerUserId },
      include: { user: { select: { name: true, email: true } } },
    });

    if (!buyer) {
      buyer = await prisma.buyerProfile.create({
        data: { userId: buyerUserId },
        include: { user: { select: { name: true, email: true } } },
      });
    }

    const productId = req.params.productId as string;

    // Verify access
    const access = await prisma.userAccess.findUnique({
      where: {
        buyerId_productId: {
          buyerId: buyer.id,
          productId,
        },
      },
    });

    if (!access) {
      return res.status(403).json({ error: 'Access denied. Course not purchased.' });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        merchant: { select: { storeName: true } },
        lessons: true,
        quizzes: true,
        certificates: {
          where: { buyerId: buyer.id },
        },
      },
    });

    if (!product) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    // If already issued, return existing certificate
    if (product.certificates.length > 0) {
      return res.json({
        success: true,
        certificate: product.certificates[0],
        message: 'Your official certificate has already been issued.',
      });
    }

    // 1. Verify Video Completion (every lesson must be >= 90% watched)
    const lessons = product.lessons;
    if (lessons.length === 0) {
      return res.status(400).json({ error: 'Course contains no lessons to certify.' });
    }

    const watchProgress = await prisma.videoWatchProgress.findMany({
      where: { buyerId: buyer.id, productId },
    });

    const uncompletedLessons = lessons.filter((lesson: any) => {
      const prog = watchProgress.find((p: any) => p.lessonId === lesson.id);
      return !prog || !prog.isCompleted || prog.watchPercent < 90;
    });

    if (uncompletedLessons.length > 0) {
      return res.status(400).json({
        error: `Certification blocked: You must watch at least 90% of every video lesson. ${uncompletedLessons.length} of ${lessons.length} lesson(s) are still incomplete.`,
        incompleteCount: uncompletedLessons.length,
        incompleteLessons: uncompletedLessons.map((l: any) => ({ id: l.id, title: l.title })),
      });
    }

    // 2. Verify Quiz Passing (every quiz must be passed)
    const quizzes = product.quizzes;
    if (quizzes.length > 0) {
      const submissions = await prisma.quizSubmission.findMany({
        where: { buyerId: buyer.id, quiz: { productId }, passed: true },
        select: { quizId: true },
      });
      const passedQuizIds = new Set(submissions.map((s: any) => s.quizId));
      const unpassedQuizzes = quizzes.filter((q: any) => !passedQuizIds.has(q.id));

      if (unpassedQuizzes.length > 0) {
        return res.status(400).json({
          error: `Certification blocked: You must pass all course tests. ${unpassedQuizzes.length} test(s) have not been passed yet.`,
          unpassedQuizzes: unpassedQuizzes.map((q: any) => ({ id: q.id, title: q.title })),
        });
      }
    }

    // Generate Certificate
    const dateStr = new Date().toISOString().substring(0, 10).replace(/-/g, '');
    const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
    const certificateNumber = `CERT-BB-${dateStr}-${randPart}`;

    const studentName = buyer.user.name || buyer.user.email.split('@')[0];
    const creatorName = product.merchant.storeName;
    const courseTitle = product.title;

    const verificationHash = crypto
      .createHash('sha256')
      .update(`${certificateNumber}|${buyer.id}|${productId}|${studentName}`)
      .digest('hex');

    const certificate = await prisma.courseCertificate.create({
      data: {
        buyerId: buyer.id,
        productId,
        certificateNumber,
        verificationHash,
        studentName,
        courseTitle,
        creatorName,
      },
    });

    return res.json({
      success: true,
      certificate,
      message: 'All video lessons (>=90%) and tests completed. Your certificate is officially issued.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * PUBLIC: Verify certificate by certificateNumber
 */
export async function getPublicCertificate(req: Request, res: Response) {
  try {
    const certificateNumber = req.params.certificateNumber as string;
    const certificate = await prisma.courseCertificate.findUnique({
      where: { certificateNumber },
      include: {
        product: { select: { id: true, title: true, category: true, type: true } },
      },
    });

    if (!certificate) {
      return res.status(404).json({ error: 'Certificate not found or invalid.' });
    }

    return res.json({
      success: true,
      valid: true,
      certificate: {
        certificateNumber: certificate.certificateNumber,
        studentName: certificate.studentName,
        courseTitle: certificate.courseTitle,
        creatorName: certificate.creatorName,
        issuedAt: certificate.issuedAt,
        verificationHash: certificate.verificationHash,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * VIDEO STREAMING: HTTP 206 Partial Content byte-range streaming for smooth playback.
 */
export async function streamCourseVideo(req: Request, res: Response) {
  try {
    const filename = req.params.filename as string;
    const safeName = path.basename(filename);
    const filePath = path.join(uploadDir, safeName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).send('Video not found');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      if (start >= fileSize) {
        res.status(416).send(`Requested range not satisfiable\n${start} >= ${fileSize}`);
        return;
      }

      const chunksize = end - start + 1;
      const file = fs.createReadStream(filePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/mp4',
      };

      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
      };
      res.writeHead(200, head);
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (err: any) {
    return res.status(500).send(`Streaming error: ${err.message}`);
  }
}
