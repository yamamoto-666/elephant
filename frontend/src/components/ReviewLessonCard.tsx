
import type {
  ReviewLesson,
  ReviewType,
} from '@/types/review';

type ReviewLessonCardProps = {
  lesson: ReviewLesson;
  reviewType: ReviewType;
  isStarting: boolean;
  disabled: boolean;
  onStart: (lessonId: number) => void;
};

export default function ReviewLessonCard({
  lesson,
  reviewType,
  isStarting,
  disabled,
  onStart,
}: ReviewLessonCardProps) {
  const questionCount =
    reviewType === 'mistakes'
      ? lesson.mistakes_count
      : reviewType === 'bookmarks'
        ? lesson.bookmarks_count
        : lesson.total_questions;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-violet-600">
        {lesson.course_title}
      </p>

      <h2 className="mt-2 text-xl font-bold text-slate-900">
        {lesson.lesson_title}
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        {questionCount} questions
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-600">
          {lesson.mistakes_count} Mistakes
        </span>

        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-600">
          {lesson.bookmarks_count} Bookmarks
        </span>
      </div>

      <button
        type="button"
        disabled={disabled || isStarting || questionCount === 0}
        onClick={() => onStart(lesson.lesson_id)}
        className="mt-6 w-full rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isStarting ? 'Starting...' : 'Start Review'}
      </button>
    </div>
  );
}
