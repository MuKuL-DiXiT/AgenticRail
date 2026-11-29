import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { CourseLesson, CourseQuiz, QuizQuestion } from '../types';
import { MarkdownNotice } from './MarkdownNotice';
import {
  X,
  UploadCloud,
  Film,
  FileQuestion,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Edit2,
  Check,
  Play,
  Save,
  HelpCircle,
} from 'lucide-react';

interface CourseCurriculumStudioProps {
  productId: string;
  productTitle: string;
  onClose: () => void;
}

export const CourseCurriculumStudio: React.FC<CourseCurriculumStudioProps> = ({
  productId,
  productTitle,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'lessons' | 'quizzes'>('lessons');
  const [lessons, setLessons] = useState<CourseLesson[]>([]);
  const [quizzes, setQuizzes] = useState<CourseQuiz[]>([]);
  const [isR2Configured, setIsR2Configured] = useState<boolean>(false);
  const [showR2Info, setShowR2Info] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Uploading state
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Preview video state
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);

  // Inline editing of lesson title
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [editingLessonTitle, setEditingLessonTitle] = useState('');

  // Quiz Form state
  const [isCreatingQuiz, setIsCreatingQuiz] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDescription, setQuizDescription] = useState('');
  const [quizLessonId, setQuizLessonId] = useState<string>('');
  const [passingScore, setPassingScore] = useState<number>(80);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([
    {
      id: 'q_1',
      question: '',
      options: ['', '', '', ''],
      correctOptionIndex: 0,
      explanation: '',
    },
  ]);
  const [savingQuiz, setSavingQuiz] = useState(false);

  const fetchCurriculum = async () => {
    try {
      setLoading(true);
      const data = await api.getCourseCurriculum(productId);
      setLessons(data.lessons || []);
      setQuizzes(data.quizzes || []);
      setIsR2Configured(Boolean(data.isR2Configured));
    } catch (err: any) {
      console.error(err);
      setStatusMessage(`Error loading curriculum: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurriculum();
  }, [productId]);

  // Handle single or bulk video upload (Max 100MB per file)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadError(null);

    // Validate 100MB size limit per file
    const maxSizeBytes = 100 * 1024 * 1024;
    for (let i = 0; i < files.length; i++) {
      if (files[i].size > maxSizeBytes) {
        setUploadError(
          `File "${files[i].name}" exceeds 100 MB limit (${(files[i].size / (1024 * 1024)).toFixed(1)} MB). Please select videos under 100 MB.`
        );
        return;
      }
    }

    try {
      setUploading(true);
      const formData = new FormData();
      for (let i = 0; i < files.length; i++) {
        formData.append('videos', files[i]);
      }

      const res = await api.uploadCourseVideos(productId, formData);
      setStatusMessage(`Uploaded ${res.lessons.length} video(s) to playlist successfully.`);
      fetchCurriculum();
    } catch (err: any) {
      setUploadError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  // Reordering lessons
  const handleMoveLesson = async (index: number, direction: 'up' | 'down') => {
    const newLessons = [...lessons];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newLessons.length) return;

    const temp = newLessons[index];
    newLessons[index] = newLessons[targetIndex];
    newLessons[targetIndex] = temp;

    setLessons(newLessons);

    try {
      const lessonIds = newLessons.map((l) => l.id);
      await api.reorderCourseLessons(productId, lessonIds);
    } catch (err: any) {
      console.error('Failed to save order:', err);
      fetchCurriculum();
    }
  };

  // Delete lesson
  const handleDeleteLesson = async (lessonId: string) => {
    if (!window.confirm('Are you sure you want to delete this video lesson?')) return;
    try {
      await api.deleteCourseLesson(productId, lessonId);
      setStatusMessage('Lesson deleted successfully.');
      fetchCurriculum();
    } catch (err: any) {
      setStatusMessage(`Delete error: ${err.message}`);
    }
  };

  // Save lesson title edit
  const handleSaveLessonTitle = async (lessonId: string) => {
    if (!editingLessonTitle.trim()) return;
    try {
      await api.updateCourseLesson(productId, lessonId, { title: editingLessonTitle.trim() });
      setEditingLessonId(null);
      fetchCurriculum();
    } catch (err: any) {
      setStatusMessage(`Failed to update title: ${err.message}`);
    }
  };

  // Quiz Form Helpers
  const handleAddQuestion = () => {
    setQuizQuestions([
      ...quizQuestions,
      {
        id: `q_${Date.now()}_${quizQuestions.length + 1}`,
        question: '',
        options: ['', '', '', ''],
        correctOptionIndex: 0,
        explanation: '',
      },
    ]);
  };

  const handleRemoveQuestion = (idx: number) => {
    if (quizQuestions.length <= 1) return;
    setQuizQuestions(quizQuestions.filter((_, i) => i !== idx));
  };

  const handleUpdateQuestion = (idx: number, field: string, value: any) => {
    const updated = [...quizQuestions];
    (updated[idx] as any)[field] = value;
    setQuizQuestions(updated);
  };

  const handleUpdateOption = (qIdx: number, optIdx: number, val: string) => {
    const updated = [...quizQuestions];
    const opts = [...updated[qIdx].options];
    opts[optIdx] = val;
    updated[qIdx].options = opts;
    setQuizQuestions(updated);
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizTitle.trim()) {
      setStatusMessage('Error: Quiz title is required.');
      return;
    }

    // Validate questions
    for (let i = 0; i < quizQuestions.length; i++) {
      const q = quizQuestions[i];
      if (!q.question.trim()) {
        setStatusMessage(`Error: Question #${i + 1} text is empty.`);
        return;
      }
      const filledOptions = q.options.filter((o) => o.trim().length > 0);
      if (filledOptions.length < 2) {
        setStatusMessage(`Error: Question #${i + 1} must have at least 2 non-empty options.`);
        return;
      }
    }

    try {
      setSavingQuiz(true);
      await api.createCourseQuiz(productId, {
        title: quizTitle.trim(),
        description: quizDescription.trim() || undefined,
        lessonId: quizLessonId || null,
        passingScorePercent: Number(passingScore),
        questions: quizQuestions,
      });

      setStatusMessage(`Test "${quizTitle}" created successfully.`);
      setIsCreatingQuiz(false);
      setQuizTitle('');
      setQuizDescription('');
      setQuizLessonId('');
      setPassingScore(80);
      setQuizQuestions([
        {
          id: 'q_1',
          question: '',
          options: ['', '', '', ''],
          correctOptionIndex: 0,
          explanation: '',
        },
      ]);
      fetchCurriculum();
    } catch (err: any) {
      setStatusMessage(`Failed to create quiz: ${err.message}`);
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    if (!window.confirm('Delete this quiz/test from the course?')) return;
    try {
      await api.deleteCourseQuiz(productId, quizId);
      setStatusMessage('Quiz deleted successfully.');
      fetchCurriculum();
    } catch (err: any) {
      setStatusMessage(`Failed to delete quiz: ${err.message}`);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="border-2 border-[#1F1E1D] bg-white w-full max-w-5xl max-h-[92vh] flex flex-col font-sans blueprint-card relative shadow-2xl">
        {/* Header with Blueprint Grid */}
        <div className="border-b border-[#E5E0D8] bg-[#F3EFE7] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-grid-fine">
          <div>
            <div className="text-[10px] font-mono font-medium text-[#DA7756] tracking-wider uppercase mb-1 flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-[#DA7756]" />
              COURSE CURRICULUM STUDIO // CLOUDFLARE R2 OBJECT STORAGE (100MB LIMIT)
            </div>
            <h2 className="text-xl font-bold text-[#1F1E1D]">{productTitle}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 text-[10px] font-mono font-medium border flex items-center gap-1.5 uppercase ${
                  isR2Configured
                    ? 'bg-[#EBF7EE] text-[#2B7A3D] border-[#B7E4BE]'
                    : 'bg-[#FFF9E6] text-[#A67C00] border-[#E8D696]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isR2Configured ? 'bg-[#2B7A3D]' : 'bg-[#A67C00]'}`} />
                {isR2Configured ? 'CLOUDFLARE R2 CONNECTED' : 'R2 READY // LOCAL FALLBACK'}
              </span>
              <button
                type="button"
                onClick={() => setShowR2Info(!showR2Info)}
                className="text-[10px] font-mono text-[#DA7756] hover:text-[#C86543] uppercase underline"
              >
                {showR2Info ? '[HIDE R2 CONFIG]' : '[R2 CONFIG GUIDE]'}
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 border border-[#E5E0D8] bg-white hover:bg-[#FAF8F5] text-[#1F1E1D] transition"
              title="Close Studio"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cloudflare R2 Info Box (Expandable) */}
        {showR2Info && (
          <div className="bg-[#FAF8F5] border-b border-[#E5E0D8] p-4 text-xs font-mono space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#1F1E1D] uppercase">Cloudflare R2 Object Storage Integration</span>
              <span className="text-[#DA7756]">Zero Egress Fees • 100 MB Limit / Video</span>
            </div>
            <p className="text-[#57534E]">
              BotBot uses the S3-compatible AWS SDK to store course videos in Cloudflare R2 (<code className="text-[#1F1E1D]">https://&lt;ACCOUNT_ID&gt;.r2.cloudflarestorage.com</code>).
            </p>
            <div className="bg-white border border-[#E5E0D8] p-2.5 text-[11px] space-y-1 text-[#1F1E1D]">
              <div><strong className="text-[#DA7756]">R2_ACCOUNT_ID:</strong> Your Cloudflare Account ID</div>
              <div><strong className="text-[#DA7756]">R2_ACCESS_KEY_ID:</strong> R2 API Token Access Key</div>
              <div><strong className="text-[#DA7756]">R2_SECRET_ACCESS_KEY:</strong> R2 API Token Secret Key</div>
              <div><strong className="text-[#DA7756]">R2_BUCKET_NAME:</strong> S3 Bucket Name (default: <code className="bg-[#FAF8F5] px-1">botbot-videos</code>)</div>
              <div><strong className="text-[#DA7756]">R2_PUBLIC_DOMAIN:</strong> (Optional) Public R2 Dev or CDN URL (e.g. <code className="bg-[#FAF8F5] px-1">https://pub-xxxxxx.r2.dev</code>)</div>
            </div>
            <p className="text-[10px] text-[#78716C]">
              * If R2 keys are omitted from <code className="text-[#1F1E1D]">Server/.env</code>, videos are seamlessly hosted via local storage at <code className="text-[#1F1E1D]">Server/uploads/videos/</code>.
            </p>
          </div>
        )}

        {/* Tab Selector */}
        <div className="border-b border-[#E5E0D8] bg-[#FAF8F5] px-5 flex gap-4">
          <button
            onClick={() => setActiveTab('lessons')}
            className={`py-3 text-xs font-mono font-medium uppercase border-b-2 flex items-center gap-2 transition ${
              activeTab === 'lessons'
                ? 'border-[#DA7756] text-[#DA7756]'
                : 'border-transparent text-[#78716C] hover:text-[#1F1E1D]'
            }`}
          >
            <Film className="w-4 h-4" />
            <span>Video Playlist ({lessons.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`py-3 text-xs font-mono font-medium uppercase border-b-2 flex items-center gap-2 transition ${
              activeTab === 'quizzes'
                ? 'border-[#DA7756] text-[#DA7756]'
                : 'border-transparent text-[#78716C] hover:text-[#1F1E1D]'
            }`}
          >
            <FileQuestion className="w-4 h-4" />
            <span>Tests & Quizzes ({quizzes.length})</span>
          </button>
        </div>

        {/* Status Notice */}
        {statusMessage && (
          <div className="p-4 border-b border-[#E5E0D8]">
            <MarkdownNotice
              content={statusMessage}
              type={statusMessage.toLowerCase().startsWith('error') ? 'error' : 'success'}
              onDismiss={() => setStatusMessage(null)}
            />
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: VIDEO PLAYLIST & UPLOAD */}
          {activeTab === 'lessons' && (
            <div className="space-y-6">
              {/* Upload Box */}
              <div className="border-2 border-dashed border-[#DA7756] bg-[#FAF8F5] p-8 text-center">
                <UploadCloud className="w-10 h-10 text-[#DA7756] mx-auto mb-2" />
                <h3 className="font-mono text-sm uppercase font-bold text-[#1F1E1D] mb-1">
                  Upload Video Lessons to Cloudflare R2
                </h3>
                <p className="text-xs font-mono text-[#78716C] mb-4">
                  Select single or multiple video files (MP4, WebM, MOV, MKV). Maximum <strong className="text-[#DA7756]">100 MB</strong> per file.
                </p>

                {uploadError && (
                  <div className="mb-4 text-xs font-mono text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] p-2.5">
                    {uploadError}
                  </div>
                )}

                <label className="inline-flex items-center gap-2 bg-[#DA7756] hover:bg-[#C86543] text-white font-mono text-xs uppercase px-6 py-3 cursor-pointer border border-[#1F1E1D] transition shadow-md font-medium">
                  <Film className="w-4 h-4" />
                  <span>{uploading ? 'UPLOADING TO STORAGE...' : 'SELECT VIDEOS (BULK OR SINGLE)'}</span>
                  <input
                    type="file"
                    multiple
                    accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/ogg"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Playlist List */}
              <div className="border border-[#E5E0D8] bg-white">
                <div className="border-b border-[#E5E0D8] bg-[#F3EFE7] p-3.5 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase font-semibold text-[#1F1E1D]">
                    Curriculum Playlist ({lessons.length} Videos)
                  </span>
                  <span className="font-mono text-[10px] text-[#78716C]">
                    Drag or use arrows to reorder playlist
                  </span>
                </div>

                {loading ? (
                  <div className="p-8 text-center font-mono text-xs text-[#78716C]">
                    Loading playlist...
                  </div>
                ) : lessons.length === 0 ? (
                  <div className="p-10 text-center font-mono text-xs text-[#78716C] space-y-1">
                    <div>No videos uploaded to this playlist yet.</div>
                    <div className="text-[11px] text-[#A8A29E]">
                      Use the upload button above to add course videos (up to 100MB each).
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E0D8]">
                    {lessons.map((lesson, index) => {
                      const isEditing = editingLessonId === lesson.id;
                      const sizeMB = lesson.sizeBytes
                        ? (lesson.sizeBytes / (1024 * 1024)).toFixed(1)
                        : null;

                      return (
                        <div
                          key={lesson.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF8F5] transition"
                        >
                          {/* Left: Reorder buttons & Title */}
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Reorder Controls */}
                            <div className="flex flex-col gap-0.5">
                              <button
                                onClick={() => handleMoveLesson(index, 'up')}
                                disabled={index === 0}
                                className="p-1 border border-[#E5E0D8] bg-white hover:bg-[#F3EFE7] disabled:opacity-30 disabled:cursor-not-allowed"
                                title="Move Up"
                              >
                                <ChevronUp className="w-3 h-3 text-[#1F1E1D]" />
                              </button>
                              <button
                                onClick={() => handleMoveLesson(index, 'down')}
                                disabled={index === lessons.length - 1}
                                className="p-1 border border-[#E5E0D8] bg-white hover:bg-[#F3EFE7] disabled:opacity-30 disabled:cursor-not-allowed"
                                title="Move Down"
                              >
                                <ChevronDown className="w-3 h-3 text-[#1F1E1D]" />
                              </button>
                            </div>

                            {/* Badge */}
                            <span className="font-mono text-xs font-semibold px-2 py-0.5 bg-[#FAF8F5] border border-[#E5E0D8] text-[#DA7756]">
                              #{index + 1}
                            </span>

                            {/* Title / Edit */}
                            {isEditing ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={editingLessonTitle}
                                  onChange={(e) => setEditingLessonTitle(e.target.value)}
                                  className="border border-[#1F1E1D] p-1 font-sans text-xs text-[#1F1E1D] bg-white"
                                />
                                <button
                                  onClick={() => handleSaveLessonTitle(lesson.id)}
                                  className="p-1 bg-[#1F1E1D] text-white"
                                  title="Save"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setEditingLessonId(null)}
                                  className="p-1 border border-[#E5E0D8] bg-white"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-[#1F1E1D] truncate flex items-center gap-2">
                                  <span>{lesson.title}</span>
                                  <button
                                    onClick={() => {
                                      setEditingLessonId(lesson.id);
                                      setEditingLessonTitle(lesson.title);
                                    }}
                                    className="text-[#78716C] hover:text-[#1F1E1D]"
                                    title="Edit title"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="font-mono text-[10px] text-[#78716C] flex items-center gap-2 mt-0.5">
                                  {sizeMB && <span>{sizeMB} MB</span>}
                                  <span>• URL: {lesson.videoUrl}</span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Right: Actions */}
                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <button
                              onClick={() => setPreviewVideoUrl(lesson.videoUrl)}
                              className="bg-white hover:bg-[#F3EFE7] border border-[#E5E0D8] text-[#1F1E1D] font-mono text-[10px] uppercase px-2.5 py-1.5 flex items-center gap-1 transition"
                            >
                              <Play className="w-3 h-3 text-[#DA7756]" />
                              <span>Preview</span>
                            </button>
                            <button
                              onClick={() => handleDeleteLesson(lesson.id)}
                              className="bg-white hover:bg-[#FEF2F2] border border-[#E5E0D8] text-[#DC2626] font-mono text-[10px] uppercase p-1.5 transition"
                              title="Delete Lesson"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: TESTS & QUIZZES */}
          {activeTab === 'quizzes' && (
            <div className="space-y-6">
              {!isCreatingQuiz ? (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#1F1E1D] uppercase font-mono">
                        Course Tests & Knowledge Checks
                      </h3>
                      <p className="text-xs text-[#57534E] font-normal">
                        Create multiple-choice tests placed after specific lessons or as a final certification exam. Students must pass all tests to receive the official certificate.
                      </p>
                    </div>
                    <button
                      onClick={() => setIsCreatingQuiz(true)}
                      className="bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono text-xs uppercase px-4 py-2 border border-[#1F1E1D] flex items-center gap-1.5 transition"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#DA7756]" />
                      <span>Create New Test</span>
                    </button>
                  </div>

                  {quizzes.length === 0 ? (
                    <div className="border border-dashed border-[#E5E0D8] bg-[#FAF8F5] p-10 text-center font-mono text-xs text-[#78716C] space-y-1">
                      <div>No quizzes or tests set for this course yet.</div>
                      <div className="text-[11px] text-[#A8A29E]">
                        Click "Create New Test" above to add knowledge checks or a final exam.
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {quizzes.map((quiz, qIndex) => {
                        const questionsList = (quiz.questions as any[]) || [];
                        const linkedLesson = lessons.find((l) => l.id === quiz.lessonId);

                        return (
                          <div
                            key={quiz.id}
                            className="border border-[#E5E0D8] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#F3EFE7] border border-[#E5E0D8] text-[#1F1E1D] uppercase">
                                  Test #{qIndex + 1}
                                </span>
                                <span className="text-xs font-bold text-[#1F1E1D]">{quiz.title}</span>
                              </div>
                              <p className="text-xs text-[#57534E] font-sans mb-1.5">
                                {quiz.description || 'Knowledge check evaluation'}
                              </p>
                              <div className="flex items-center gap-3 font-mono text-[10px] text-[#78716C]">
                                <span>Placement: {linkedLesson ? `After: ${linkedLesson.title}` : 'Final Course Exam'}</span>
                                <span>• Questions: {questionsList.length}</span>
                                <span className="text-[#2B7A3D] font-semibold">
                                  Passing Requirement: {quiz.passingScorePercent}%
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleDeleteQuiz(quiz.id)}
                                className="border border-[#E5E0D8] hover:border-red-400 text-[#DC2626] font-mono text-[10px] uppercase p-2 transition"
                                title="Delete Test"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* Quiz Creation Form */
                <form onSubmit={handleSaveQuiz} className="border border-[#E5E0D8] bg-white p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
                    <h3 className="font-mono text-xs uppercase font-bold text-[#1F1E1D] flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-[#DA7756]" />
                      <span>Test / Quiz Configuration</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsCreatingQuiz(false)}
                      className="text-xs font-mono text-[#78716C] hover:text-[#1F1E1D]"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                        Test Title *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Module 1 Knowledge Check or Final Exam"
                        value={quizTitle}
                        onChange={(e) => setQuizTitle(e.target.value)}
                        className="w-full border border-[#E5E0D8] p-2 text-xs font-sans text-[#1F1E1D] bg-[#FAF8F5] focus:outline-none focus:border-[#DA7756]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                        Placement In Course
                      </label>
                      <select
                        value={quizLessonId}
                        onChange={(e) => setQuizLessonId(e.target.value)}
                        className="w-full border border-[#E5E0D8] p-2 text-xs font-mono text-[#1F1E1D] bg-[#FAF8F5] focus:outline-none focus:border-[#DA7756]"
                      >
                        <option value="">Final Course Certification Exam (At the end)</option>
                        {lessons.map((l, i) => (
                          <option key={l.id} value={l.id}>
                            After Lesson #{i + 1}: {l.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                        Description / Instructions (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Pass this test with 80% or higher to unlock the next chapter."
                        value={quizDescription}
                        onChange={(e) => setQuizDescription(e.target.value)}
                        className="w-full border border-[#E5E0D8] p-2 text-xs font-sans text-[#1F1E1D] bg-[#FAF8F5] focus:outline-none focus:border-[#DA7756]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[11px] font-mono text-[#78716C] uppercase">
                          Passing Threshold Requirement: {passingScore}%
                        </label>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="100"
                        step="5"
                        value={passingScore}
                        onChange={(e) => setPassingScore(Number(e.target.value))}
                        className="w-full accent-[#DA7756] cursor-pointer"
                      />
                      <div className="flex justify-between text-[9px] font-mono text-[#A8A29E] mt-0.5">
                        <span>50%</span>
                        <span>80% (Standard)</span>
                        <span>100% (Strict)</span>
                      </div>
                    </div>
                  </div>

                  {/* Question Builder */}
                  <div className="pt-4 border-t border-[#E5E0D8] space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-mono text-xs uppercase font-bold text-[#1F1E1D]">
                        Questions ({quizQuestions.length})
                      </h4>
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="border border-[#1F1E1D] bg-[#FAF8F5] hover:bg-[#F3EFE7] text-[#1F1E1D] font-mono text-[10px] uppercase px-3 py-1.5 flex items-center gap-1 transition"
                      >
                        <Plus className="w-3 h-3 text-[#DA7756]" />
                        <span>Add Question</span>
                      </button>
                    </div>

                    <div className="space-y-4">
                      {quizQuestions.map((q, qIdx) => (
                        <div key={q.id} className="border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-[#DA7756]">
                              Question #{qIdx + 1}
                            </span>
                            {quizQuestions.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveQuestion(qIdx)}
                                className="text-xs font-mono text-[#DC2626] hover:underline"
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          <input
                            type="text"
                            required
                            placeholder={`e.g. What is the primary purpose of HTTP 206 Partial Content?`}
                            value={q.question}
                            onChange={(e) => handleUpdateQuestion(qIdx, 'question', e.target.value)}
                            className="w-full border border-[#E5E0D8] p-2 text-xs font-sans text-[#1F1E1D] bg-white focus:outline-none focus:border-[#DA7756]"
                          />

                          {/* Options */}
                          <div className="space-y-2 pt-1">
                            <div className="text-[10px] font-mono text-[#78716C] uppercase">
                              Select the radio next to the correct answer:
                            </div>
                            {q.options.map((opt, optIdx) => (
                              <div key={optIdx} className="flex items-center gap-2">
                                <input
                                  type="radio"
                                  name={`correct_${q.id}`}
                                  checked={q.correctOptionIndex === optIdx}
                                  onChange={() => handleUpdateQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                  className="accent-[#DA7756] cursor-pointer"
                                />
                                <input
                                  type="text"
                                  required
                                  placeholder={`Option ${optIdx + 1}`}
                                  value={opt}
                                  onChange={(e) => handleUpdateOption(qIdx, optIdx, e.target.value)}
                                  className="flex-1 border border-[#E5E0D8] p-1.5 text-xs font-sans text-[#1F1E1D] bg-white focus:outline-none focus:border-[#DA7756]"
                                />
                              </div>
                            ))}
                          </div>

                          {/* Explanation */}
                          <div>
                            <input
                              type="text"
                              placeholder="Explanation for students upon grading (optional)"
                              value={q.explanation || ''}
                              onChange={(e) => handleUpdateQuestion(qIdx, 'explanation', e.target.value)}
                              className="w-full border border-[#E5E0D8] p-1.5 text-[11px] font-sans text-[#78716C] bg-white focus:outline-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Submit Quiz Button */}
                  <div className="pt-4 border-t border-[#E5E0D8] flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setIsCreatingQuiz(false)}
                      className="border border-[#E5E0D8] bg-white px-4 py-2 font-mono text-xs uppercase"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingQuiz}
                      className="bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono text-xs uppercase px-5 py-2 border border-[#1F1E1D] flex items-center gap-1.5 transition"
                    >
                      <Save className="w-3.5 h-3.5 text-[#DA7756]" />
                      <span>{savingQuiz ? 'SAVING TEST...' : 'SAVE TEST TO COURSE'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Video Preview Modal */}
        {previewVideoUrl && (
          <div className="fixed inset-0 bg-black/80 z-60 flex items-center justify-center p-4">
            <div className="border border-[#1F1E1D] bg-[#141413] w-full max-w-3xl p-4 space-y-3">
              <div className="flex items-center justify-between text-white border-b border-[#33312E] pb-2">
                <span className="font-mono text-xs uppercase font-bold text-[#DA7756]">
                  Previewing Video File
                </span>
                <button
                  onClick={() => setPreviewVideoUrl(null)}
                  className="text-[#A8A29E] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <video
                src={previewVideoUrl}
                controls
                autoPlay
                className="w-full max-h-[70vh] bg-black"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
