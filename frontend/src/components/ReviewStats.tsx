import type { ReviewSummary } from '@/types/review';

type ReviewStatsProps = {
  summary: ReviewSummary;
};

export default function ReviewStats({
  summary,
}: ReviewStatsProps) {
  const stats = [
    {
      label: 'Total Questions',
      value: summary.total_questions,
      color: 'text-violet-600',
    },
    {
      label: 'Mistakes',
      value: summary.mistakes_count,
      color: 'text-red-500',
    },
    {
      label: 'Bookmarks',
      value: summary.bookmarks_count,
      color: 'text-amber-500',
    },
  ];

  return (
    <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <p className="text-sm font-medium text-slate-500">
            {stat.label}
          </p>

          <p className={`mt-3 text-3xl font-bold ${stat.color}`}>
            {stat.value}
          </p>
        </div>
      ))}
    </div>
  );
}
