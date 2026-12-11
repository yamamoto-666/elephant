'use client';

type BookmarkButtonProps = {
  isBookmarked: boolean;
  isUpdating: boolean;
  disabled?: boolean;
  onToggle: () => void;
};

export default function BookmarkButton({
  isBookmarked,
  isUpdating,
  disabled = false,
  onToggle,
}: BookmarkButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isBookmarked}
      aria-label={
        isBookmarked
          ? 'Remove bookmark'
          : 'Bookmark question'
      }
      disabled={disabled || isUpdating}
      onClick={onToggle}
      className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        isBookmarked
          ? 'border-amber-300 bg-amber-50 text-amber-600'
          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
      }`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill={isBookmarked ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 4h12v17l-6-4-6 4z" />
      </svg>

      {isUpdating
        ? 'Saving...'
        : isBookmarked
          ? 'Saved'
          : 'Save'}
    </button>
  );
}
