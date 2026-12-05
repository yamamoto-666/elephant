
import Image from 'next/image';
import type { ProgressResponse } from '@/types/progress';

type ProgressStatsProps = {
  progress: ProgressResponse;
};

export default function ProgressStats({
  progress,
}: ProgressStatsProps) {
  const stats = [
    {
      label: 'Total XP',
      value: progress.total_xp.toLocaleString('en-US'),
      description: 'Total experience earned',
      color: 'text-amber-600',
      image: '/images/image15.png',
    },
    {
      label: 'Current Level',
      value: progress.level,
      description: 'Your current level',
      color: 'text-green-600',
      image: '/images/image12.png',
    },
    {
      label: 'Completed Lessons',
      value: progress.completed_lessons.toLocaleString('en-US'),
      description: 'Lessons completed',
      color: 'text-violet-600',
      image: '/images/image13.png',
    },
    {
      label: 'Average Score',
      value: `${progress.average_score ?? 0}%`,
      description: 'Average quiz performance',
      color: 'text-blue-600',
      image: '/images/image16.png',
    },
  ];


  return (
    <section
      aria-label="Learning statistics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          {/* Stat label and icon */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">
              {stat.label}
            </p>

            <Image
              src={stat.image}
              alt=""
              width={56}
              height={56}
              className="h-14 w-14 shrink-0 rounded-full object-contain"
            />
          </div>

          {/* Stat value */}
          <p
            className={`mt-2 text-3xl font-bold tracking-tight tabular-nums ${stat.color}`}
          >
            {stat.value}
          </p>

          {/* Stat description */}
          <p className="mt-2 text-sm text-slate-500">
            {stat.description}
          </p>
        </div>
      ))}
    </section>
  );
}
