import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import {
  StudentCoursePlayerState,
  CourseLesson,
  CourseQuiz,
  QuizQuestionResult,
} from '../types';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Award,
  FileQuestion,
  FileCheck,
  Clock,
  Printer,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { MarkdownNotice } from './MarkdownNotice';

interface CoursePlayerViewProps {
  productId: string;
  onBack: () => void;
}

export const CoursePlayerView: React.FC<CoursePlayerViewProps> = ({ productId, onBack }) => {
  const [data, setData] = useState<StudentCoursePlayerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active view: lesson or quiz
  const [selectedLesson, setSelectedLesson] = useState<CourseLesson | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<CourseQuiz | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizResults, setQuizResults] = useState<{
    scorePercent: number;
    passed: boolean;
    passingScorePercent: number;
    questionResults: QuizQuestionResult[];
    message: string;
  } | null>(null);

  // Certificate Modal
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [issuingCert, setIssuingCert] = useState(false);
  const [certNotice, setCertNotice] = useState<string | null>(null);

  // Video playback ref & state
  const videoRef = useRef<HTMLVideoElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [justCompletedLessonId, setJustCompletedLessonId] = useState<string | null>(null);

  const fetchPlayerData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getStudentCoursePlayer(productId);
      setData(res);

      // Default select first uncompleted lesson, or first lesson
      if (res.lessons.length > 0 && !selectedLesson && !activeQuiz) {
        const firstUnfinished = res.lessons.find((l) => !l.progress?.isCompleted) || res.lessons[0];
        setSelectedLesson(firstUnfinished);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load course player');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlayerData();
  }, [productId]);

  // Video time update tracking & auto 90% completion
  const handleTimeUpdate = async () => {
    if (!videoRef.current || !selectedLesson) return;
    const pos = videoRef.current.currentTime;
    const dur = videoRef.current.duration || selectedLesson.duration || 1;
    setCurrentTime(pos);
    setDuration(dur);

    // Sync progress to backend roughly every 4 seconds or when reaching 90%
    const currentPercent = Math.min(100, Math.round((pos / dur) * 100));
    const isAlreadyCompleted = selectedLesson.progress?.isCompleted;

    if (Math.floor(pos) % 4 === 0 || (!isAlreadyCompleted && currentPercent >= 90)) {
      try {
        const res = await api.updateVideoProgress(productId, {
          lessonId: selectedLesson.id,
          position: pos,
          duration: dur,
        });

        // Update local state smoothly
        setData((prev) => {
          if (!prev) return prev;
          const updatedLessons = prev.lessons.map((l) => {
            if (l.id === selectedLesson.id) {
              return {
                ...l,
                progress: {
                  lessonId: l.id,
                  duration: dur,
                  lastWatchedPosition: res.progress.lastWatchedPosition,
                  maxWatchedPosition: res.progress.maxWatchedPosition,
                  watchPercent: res.progress.watchPercent,
                  isCompleted: res.progress.isCompleted,
                  completedAt: res.progress.completedAt,
                },
              };
            }
            return l;
          });

          const completedCount = updatedLessons.filter((l) => l.progress?.isCompleted).length;
          const allCompleted = completedCount === prev.lessons.length && prev.lessons.length > 0;

          return {
            ...prev,
            lessons: updatedLessons,
            stats: {
              ...prev.stats,
              completedVideos: completedCount,
              overallWatchPercent: Math.round((completedCount / prev.lessons.length) * 100),
              allVideosCompleted: allCompleted,
              isEligibleForCertificate: allCompleted && prev.stats.allQuizzesPassed,
            },
          };
        });

        if (res.isCompletedNow) {
          setJustCompletedLessonId(selectedLesson.id);
          setTimeout(() => setJustCompletedLessonId(null), 4000);
        }
      } catch (e) {
        console.warn('Progress sync warning:', e);
      }
    }
  };

  // Lesson selection
  const handleSelectLesson = (lesson: CourseLesson) => {
    setActiveQuiz(null);
    setQuizResults(null);
    setSelectedLesson(lesson);
  };

  // Quiz selection
  const handleSelectQuiz = (quiz: CourseQuiz) => {
    setSelectedLesson(null);
    setActiveQuiz(quiz);
    setQuizAnswers({});
    setQuizResults(null);
  };

  // Submit Quiz
  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuiz) return;

    try {
      setQuizSubmitting(true);
      const res = await api.submitQuiz(productId, activeQuiz.id, quizAnswers);
      setQuizResults(res);

      // Refresh player state to recompute passed quiz stats
      const refreshed = await api.getStudentCoursePlayer(productId);
      setData(refreshed);
    } catch (err: any) {
      alert(`Error submitting quiz: ${err.message}`);
    } finally {
      setQuizSubmitting(false);
    }
  };

  // Issue Certificate
  const handleIssueCertificate = async () => {
    try {
      setIssuingCert(true);
      setCertNotice(null);
      const res = await api.issueCertificate(productId);
      setData((prev) => (prev ? { ...prev, certificate: res.certificate } : prev));
      setShowCertificateModal(true);
    } catch (err: any) {
      setCertNotice(`Error issuing certificate: ${err.message}`);
    } finally {
      setIssuingCert(false);
    }
  };

  const formatSeconds = (sec: number) => {
    if (!sec || isNaN(sec)) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="py-20 text-center font-mono text-xs text-[#78716C] bg-white border border-[#E5E0D8]">
        <div className="inline-block w-4 h-4 border-2 border-[#DA7756] border-t-transparent animate-spin mb-3" />
        <div>LOADING VIDEO COURSE RUNTIME & CURRICULUM...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="border border-[#E5E0D8] bg-white p-8 space-y-4">
        <button
          onClick={onBack}
          className="text-xs font-mono text-[#DA7756] hover:underline flex items-center gap-1.5 uppercase font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Library
        </button>
        <div className="border border-red-200 bg-[#FEF2F2] p-4 text-xs font-mono text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error || 'Unable to access course video player.'}</span>
        </div>
      </div>
    );
  }

  const { course, lessons, finalQuizzes, stats, certificate } = data;

  return (
    <div className="space-y-6 font-sans">
      {/* Top Header & Progress HUD with Blueprint Grid */}
      <div className="border border-[#E5E0D8] bg-[#F3EFE7] p-5 blueprint-card bg-grid-fine relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <button
              onClick={onBack}
              className="text-[11px] font-mono text-[#DA7756] hover:underline flex items-center gap-1.5 uppercase font-medium mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to My Library
            </button>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-medium px-2 py-0.5 border border-[#F3C4B3] bg-[#FDF2EE] text-[#DA7756] uppercase">
                VIDEO COURSE // FULL CURRICULUM UNLOCKED
              </span>
              <span className="text-[10px] font-mono text-[#78716C]">
                Creator: {course.creatorName}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#1F1E1D] mt-1 font-sans">
              {course.title}
            </h1>
          </div>

          {/* Progress Overview & Certificate Action */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="border border-[#E5E0D8] bg-white px-3.5 py-2">
              <div className="text-[9px] font-mono text-[#78716C] uppercase font-medium">
                Video Lessons Completed
              </div>
              <div className="text-sm font-bold font-mono text-[#1F1E1D]">
                {stats.completedVideos} / {stats.totalVideos} ({stats.overallWatchPercent}%)
              </div>
            </div>

            <div className="border border-[#E5E0D8] bg-white px-3.5 py-2">
              <div className="text-[9px] font-mono text-[#78716C] uppercase font-medium">
                Quizzes & Tests Passed
              </div>
              <div className="text-sm font-bold font-mono text-[#2B7A3D]">
                {stats.passedQuizzes} / {stats.totalQuizzes}
              </div>
            </div>

            {certificate ? (
              <button
                onClick={() => setShowCertificateModal(true)}
                className="bg-[#2B7A3D] hover:bg-[#236331] text-white font-mono font-medium text-xs uppercase px-4 py-3 border border-[#1F1E1D] transition flex items-center gap-2"
              >
                <Award className="w-4 h-4" />
                <span>VIEW CERTIFICATE</span>
              </button>
            ) : (
              <button
                onClick={handleIssueCertificate}
                disabled={!stats.isEligibleForCertificate || issuingCert}
                className={`font-mono font-medium text-xs uppercase px-4 py-3 border border-[#1F1E1D] transition flex items-center gap-2 ${
                  stats.isEligibleForCertificate
                    ? 'bg-[#DA7756] hover:bg-[#C86543] text-white cursor-pointer'
                    : 'bg-[#E5E0D8] text-[#78716C] cursor-not-allowed opacity-80'
                }`}
                title={
                  stats.isEligibleForCertificate
                    ? 'All requirements satisfied. Click to issue official certificate!'
                    : 'Requires 100% of videos watched to >=90% and all tests passed'
                }
              >
                <Award className="w-4 h-4" />
                <span>{issuingCert ? 'ISSUING...' : 'CLAIM CERTIFICATE'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Global Progress Bar */}
        <div className="mt-4 pt-3 border-t border-[#E5E0D8]">
          <div className="flex justify-between text-[11px] font-mono mb-1 text-[#57534E]">
            <span>Certification Requirement: 90% watch time on every video & pass all tests</span>
            <span className="font-semibold text-[#1F1E1D]">
              {stats.allVideosCompleted && stats.allQuizzesPassed
                ? 'CERTIFICATION UNLOCKED'
                : `${stats.completedVideos}/${stats.totalVideos} Videos Done`}
            </span>
          </div>
          <div className="w-full bg-[#E5E0D8] h-2 relative overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                stats.isEligibleForCertificate ? 'bg-[#2B7A3D]' : 'bg-[#DA7756]'
              }`}
              style={{ width: `${stats.overallWatchPercent}%` }}
            />
          </div>
        </div>
      </div>

      {certNotice && (
        <MarkdownNotice
          content={certNotice}
          type="error"
          onDismiss={() => setCertNotice(null)}
        />
      )}

      {justCompletedLessonId && (
        <div className="bg-[#EBF7EE] border border-[#B7E4BE] p-3 text-xs font-mono text-[#2B7A3D] flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#2B7A3D]" />
          <span>Lesson verified! 90% watch threshold reached. Progress updated in your permanent record.</span>
        </div>
      )}

      {/* Main Learning Grid: Player / Test on Left, Playlist on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Columns: Video Player or Quiz Runner */}
        <div className="lg:col-span-2 space-y-4">
          {selectedLesson ? (
            <div className="border border-[#E5E0D8] bg-white p-4 space-y-4">
              
              {/* HTML5 Video Player */}
              <div className="bg-black relative aspect-video flex items-center justify-center overflow-hidden border border-[#1F1E1D]">
                <video
                  ref={videoRef}
                  src={selectedLesson.videoUrl}
                  controls
                  controlsList="nodownload"
                  onTimeUpdate={handleTimeUpdate}
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Lesson Metadata & Tracking Stats */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
                <div>
                  <div className="text-[10px] font-mono font-medium text-[#78716C] uppercase">
                    LESSON {selectedLesson.orderIndex + 1}
                  </div>
                  <h2 className="text-base font-semibold text-[#1F1E1D]">
                    {selectedLesson.title}
                  </h2>
                </div>

                <div className="flex items-center gap-3 font-mono text-xs">
                  <div className="text-right">
                    <div className="text-[10px] text-[#78716C] uppercase">Watched</div>
                    <div className="font-semibold text-[#1F1E1D]">
                      {selectedLesson.progress?.watchPercent || Math.round((currentTime / (duration || 1)) * 100)}%
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] text-[#78716C] uppercase">Timestamp</div>
                    <div className="text-[#57534E]">
                      {formatSeconds(currentTime)} / {formatSeconds(duration || selectedLesson.duration)}
                    </div>
                  </div>

                  <div>
                    {selectedLesson.progress?.isCompleted ? (
                      <span className="text-[10px] font-mono px-2 py-1 bg-[#EBF7EE] text-[#2B7A3D] border border-[#B7E4BE] flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        COMPLETED (&gt;=90%)
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono px-2 py-1 bg-[#FAF8F5] text-[#78716C] border border-[#E5E0D8] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#DA7756]" />
                        IN PROGRESS
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Description */}
              {selectedLesson.description && (
                <div className="text-xs text-[#57534E] font-sans leading-relaxed">
                  {selectedLesson.description}
                </div>
              )}
            </div>
          ) : activeQuiz ? (
            <div className="border border-[#E5E0D8] bg-white p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-4">
                <div>
                  <span className="text-[10px] font-mono font-medium px-2 py-0.5 bg-[#FAF8F5] border border-[#E5E0D8] text-[#DA7756] uppercase">
                    COURSE TEST // PASSING SCORE: {activeQuiz.passingScorePercent}%
                  </span>
                  <h2 className="text-lg font-semibold text-[#1F1E1D] mt-1 font-sans">
                    {activeQuiz.title}
                  </h2>
                </div>
                {activeQuiz.passed && (
                  <span className="text-[10px] font-mono px-2.5 py-1 bg-[#EBF7EE] text-[#2B7A3D] border border-[#B7E4BE] font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    TEST PASSED ({activeQuiz.bestScore}%)
                  </span>
                )}
              </div>

              {activeQuiz.description && (
                <p className="text-xs text-[#57534E] font-sans leading-relaxed">
                  {activeQuiz.description}
                </p>
              )}

              {/* Quiz Submission Result Banner */}
              {quizResults && (
                <div
                  className={`p-4 border font-mono text-xs ${
                    quizResults.passed
                      ? 'bg-[#EBF7EE] border-[#B7E4BE] text-[#2B7A3D]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                  }`}
                >
                  <div className="font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    {quizResults.passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    <span>{quizResults.message}</span>
                  </div>
                  <div className="text-[11px] mt-2">
                    Score: {quizResults.scorePercent}% • Required: {quizResults.passingScorePercent}%
                  </div>
                </div>
              )}

              {/* Questions List */}
              <form onSubmit={handleSubmitQuiz} className="space-y-6">
                {(activeQuiz.questions || []).map((q, qIndex) => {
                  const qId = q.id || `q_${qIndex}`;
                  const selectedOpt = quizAnswers[qId];
                  const questionResult = quizResults?.questionResults?.find((r) => r.id === qId);

                  return (
                    <div
                      key={qId}
                      className={`p-4 border ${
                        questionResult
                          ? questionResult.isCorrect
                            ? 'bg-[#F9FDF9] border-[#B7E4BE]'
                            : 'bg-[#FFF9F9] border-[#FECACA]'
                          : 'bg-[#FAF8F5] border-[#E5E0D8]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="text-xs font-semibold text-[#1F1E1D] font-sans">
                          {qIndex + 1}. {q.question}
                        </div>
                        {questionResult && (
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 border ${
                              questionResult.isCorrect
                                ? 'bg-[#EBF7EE] text-[#2B7A3D] border-[#B7E4BE]'
                                : 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
                            }`}
                          >
                            {questionResult.isCorrect ? 'CORRECT' : 'INCORRECT'}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        {q.options.map((opt, optIndex) => {
                          const isChecked = selectedOpt === optIndex;
                          return (
                            <label
                              key={optIndex}
                              className={`flex items-center gap-3 p-2.5 text-xs font-mono border cursor-pointer transition ${
                                isChecked
                                  ? 'bg-white border-[#DA7756] text-[#1F1E1D] font-medium'
                                  : 'bg-white border-[#E5E0D8] text-[#57534E] hover:border-[#1F1E1D]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={qId}
                                checked={isChecked}
                                onChange={() => setQuizAnswers({ ...quizAnswers, [qId]: optIndex })}
                                className="accent-[#DA7756]"
                              />
                              <span>
                                {String.fromCharCode(65 + optIndex)}. {opt}
                              </span>
                            </label>
                          );
                        })}
                      </div>

                      {questionResult?.explanation && (
                        <div className="mt-3 text-[11px] font-sans text-[#57534E] bg-white p-2.5 border border-[#E5E0D8]">
                          <strong>Explanation:</strong> {questionResult.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="flex items-center justify-between pt-4 border-t border-[#E5E0D8]">
                  <button
                    type="button"
                    onClick={() => {
                      if (lessons.length > 0) handleSelectLesson(lessons[0]);
                    }}
                    className="text-xs font-mono text-[#78716C] hover:text-[#1F1E1D] uppercase"
                  >
                    Return to Video Lesson
                  </button>

                  <button
                    type="submit"
                    disabled={quizSubmitting}
                    className="bg-[#1F1E1D] hover:bg-[#33312E] disabled:bg-[#78716C] text-white font-mono font-medium text-xs uppercase px-6 py-2.5 border border-[#1F1E1D] transition"
                  >
                    {quizSubmitting ? 'GRADING TEST...' : 'SUBMIT TEST FOR GRADING'}
                  </button>
                </div>
              </form>
            </div>
          ) : null}
        </div>

        {/* Right Column: Playlist / Curriculum Sidebar */}
        <div className="border border-[#E5E0D8] bg-white p-4 space-y-4">
          <div className="pb-3 border-b border-[#E5E0D8]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-[#DA7756] uppercase font-semibold">
                CURRICULUM PLAYLIST
              </span>
              <span className="text-[10px] font-mono text-[#78716C]">
                {stats.completedVideos}/{stats.totalVideos} COMPLETE
              </span>
            </div>
            <h3 className="text-sm font-semibold text-[#1F1E1D] mt-0.5">
              Course Modules & Quizzes
            </h3>
          </div>

          <div className="space-y-2 max-h-[700px] overflow-y-auto pr-1">
            {lessons.map((lesson, idx) => {
              const isSelected = selectedLesson?.id === lesson.id;
              const isDone = lesson.progress?.isCompleted;
              const percent = lesson.progress?.watchPercent || 0;

              return (
                <div key={lesson.id} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectLesson(lesson)}
                    className={`w-full text-left p-3 border transition flex items-start gap-2.5 ${
                      isSelected
                        ? 'border-[#DA7756] bg-[#FAF8F5]'
                        : 'border-[#E5E0D8] bg-white hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[#2B7A3D]" />
                      ) : percent > 0 ? (
                        <Clock className="w-4 h-4 text-[#DA7756]" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#A8A29E]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-mono text-[#78716C]">
                        {idx + 1}. Video Lesson
                      </div>
                      <div className="text-xs font-semibold text-[#1F1E1D] truncate">
                        {lesson.title}
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-[#78716C] mt-1">
                        <span>{formatSeconds(lesson.duration)}</span>
                        <span>{percent}% watched</span>
                      </div>
                    </div>
                  </button>

                  {/* Attached Quizzes immediately after this lesson */}
                  {(lesson.quizzes || []).map((quiz) => (
                    <button
                      key={quiz.id}
                      type="button"
                      onClick={() => handleSelectQuiz(quiz)}
                      className={`w-full ml-3 text-left p-2.5 border transition flex items-center justify-between gap-2 text-xs font-mono ${
                        activeQuiz?.id === quiz.id
                          ? 'border-[#DA7756] bg-[#FAF8F5]'
                          : 'border-[#E5E0D8] bg-[#FDFBF7] hover:bg-white'
                      }`}
                      style={{ width: 'calc(100% - 0.75rem)' }}
                    >
                      <div className="flex items-center gap-2 truncate">
                        {quiz.passed ? (
                          <FileCheck className="w-3.5 h-3.5 text-[#2B7A3D] shrink-0" />
                        ) : (
                          <FileQuestion className="w-3.5 h-3.5 text-[#DA7756] shrink-0" />
                        )}
                        <span className="truncate">{quiz.title}</span>
                      </div>
                      <span
                        className={`text-[9px] px-1.5 py-0.5 border shrink-0 ${
                          quiz.passed
                            ? 'bg-[#EBF7EE] text-[#2B7A3D] border-[#B7E4BE]'
                            : 'bg-[#FAF8F5] text-[#78716C] border-[#E5E0D8]'
                        }`}
                      >
                        {quiz.passed ? 'PASSED' : `REQ ${quiz.passingScorePercent}%`}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })}

            {/* Course Final Quizzes */}
            {finalQuizzes.length > 0 && (
              <div className="pt-3 border-t border-[#E5E0D8] space-y-1.5">
                <div className="text-[10px] font-mono text-[#78716C] uppercase font-semibold">
                  Course Examination & Final Tests
                </div>
                {finalQuizzes.map((quiz) => (
                  <button
                    key={quiz.id}
                    type="button"
                    onClick={() => handleSelectQuiz(quiz)}
                    className={`w-full text-left p-3 border transition flex items-center justify-between gap-2 text-xs font-mono ${
                      activeQuiz?.id === quiz.id
                        ? 'border-[#DA7756] bg-[#FAF8F5]'
                        : 'border-[#E5E0D8] bg-[#FDFBF7] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {quiz.passed ? (
                        <FileCheck className="w-4 h-4 text-[#2B7A3D] shrink-0" />
                      ) : (
                        <FileQuestion className="w-4 h-4 text-[#DA7756] shrink-0" />
                      )}
                      <span className="font-semibold truncate">{quiz.title}</span>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 border shrink-0 ${
                        quiz.passed
                          ? 'bg-[#EBF7EE] text-[#2B7A3D] border-[#B7E4BE]'
                          : 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
                      }`}
                    >
                      {quiz.passed ? 'PASSED' : `REQ ${quiz.passingScorePercent}%`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Official Certificate Modal */}
      {showCertificateModal && certificate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white border-2 border-[#1F1E1D] max-w-2xl w-full p-8 space-y-6 shadow-2xl relative">
            <button
              onClick={() => setShowCertificateModal(false)}
              className="absolute top-4 right-4 text-[#78716C] hover:text-[#1F1E1D] text-xs font-mono"
            >
              [CLOSE ✕]
            </button>

            {/* Certificate Canvas / Card */}
            <div className="border-4 border-double border-[#1F1E1D] p-8 text-center bg-[#FDFBF7] relative">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#DA7756] mb-2 font-bold flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#DA7756]" />
                BOTBOT VIRTUAL COMMERCE ACADEMY // VERIFIED CREDENTIAL
              </div>

              <h2 className="text-2xl font-serif font-bold text-[#1F1E1D] uppercase tracking-wide">
                Certificate of Completion
              </h2>

              <p className="text-xs font-sans text-[#78716C] mt-2 italic">
                This is to certify that
              </p>

              <div className="text-xl font-bold font-sans text-[#1F1E1D] my-3 border-b-2 border-[#1F1E1D] inline-block px-6 pb-1">
                {certificate.studentName}
              </div>

              <p className="text-xs font-sans text-[#57534E] max-w-lg mx-auto leading-relaxed">
                has successfully mastered all video modules (watched &gt;= 90%) and rigorously passed all course examination requirements for
              </p>

              <div className="text-lg font-bold font-sans text-[#DA7756] my-3">
                {certificate.courseTitle}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-8 pt-6 border-t border-[#E5E0D8] text-left font-mono text-[11px] text-[#78716C]">
                <div>
                  <div className="text-[9px] uppercase font-semibold text-[#1F1E1D]">Instructor / Creator</div>
                  <div>{certificate.creatorName}</div>
                </div>

                <div>
                  <div className="text-[9px] uppercase font-semibold text-[#1F1E1D]">Issue Date</div>
                  <div>{new Date(certificate.issuedAt).toLocaleDateString()}</div>
                </div>

                <div className="text-right">
                  <div className="text-[9px] uppercase font-semibold text-[#1F1E1D]">Certificate ID</div>
                  <div className="font-bold text-[#1F1E1D]">{certificate.certificateNumber}</div>
                </div>
              </div>

              <div className="mt-4 text-[9px] font-mono text-[#A8A29E] break-all">
                SHA-256 HASH: {certificate.verificationHash}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-[10px] font-mono text-[#2B7A3D] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Permanent Cryptographic Credential
              </span>

              <button
                onClick={() => window.print()}
                className="bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono text-xs uppercase px-4 py-2 border border-[#1F1E1D] transition flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Certificate / PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
