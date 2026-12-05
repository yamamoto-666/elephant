import Image from 'next/image';
import type { ProgressResponse } from '@/types/progress';

type StudyStreakProps = {
  streak: ProgressResponse['study_streak'];
  activity: ProgressResponse['learning_activity'];
};

const CHALLENGE_GOAL = 30;

const weekdays = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export default function StudyStreak({
  streak,
  activity,
}: StudyStreakProps) {
  //challenge progress
  const challengeDays = Math.min(
    CHALLENGE_GOAL,
    Math.max(0, streak)
  );

  const percentage = Math.round(
    (challengeDays / CHALLENGE_GOAL) * 100
  );

  const remainingDays = CHALLENGE_GOAL - challengeDays;

  //current week
  const today = new Date();
  const todayKey = formatDate(today);

  const monday = new Date(today);

  monday.setUTCDate(
      today.getUTCDate() - ((today.getUTCDay() + 6) % 7)
    );

  const completedDates = new Set(
    activity
      .filter((day) => day.completed_quizzes > 0)
      .map((day) => day.date)
  );

  const weeklyActivity = weekdays.map((label, index) => {
    const date = new Date(monday);

    date.setUTCDate(monday.getUTCDate() + index);

    const dateKey = formatDate(date);
    const isFuture = dateKey > todayKey;

    return {
      label,
      date: dateKey,
      completed: !isFuture && completedDates.has(dateKey),
      isToday: dateKey === todayKey,
      isFuture,
    };
  });

  const completedDays = weeklyActivity.filter(
    (day) => day.completed
  ).length;


  return (
    <section
      aria-label="Study streak"
      className="space-y-6"
    >
      {/* Section heading */}
      <div>
        <h2 className="text-xl font-semibold text-slate-900">
          Study Streak
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Build a habit. Make progress every day.
        </p>
      </div>

      {/* Current streak card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">

          <Image
            src="/images/image11.png"
            alt=""
            width={112}
            height={112}
            className="h-28 w-28 rounded-full object-cover"
          />

          <p className="mt-3 text-sm font-medium text-slate-500">
            Current Streak
          </p>

          <p className="mt-2 text-5xl font-bold tracking-tight text-slate-900">
            {streak}{' '}
            <span className="text-3xl">
              {streak === 1 ? 'day' : 'days'}
            </span>
          </p>

          <p className="mt-3 text-sm text-slate-500">
            {streak === 0
              ? 'Start your learning journey today!'
              : 'Keep the momentum going!'}
          </p>

        </div>

        {/* Weekly activity */}
        <div className="mt-8 border-t border-slate-200 pt-6">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">
              This Week
            </h3>

            <span className="text-sm font-medium text-violet-600">
              {completedDays}/7 days
            </span>
          </div>

          <div className="mt-6 grid grid-cols-7 gap-1 sm:gap-4">
            {weeklyActivity.map((day) => (
              <div
                key={day.date}
                className="flex flex-col items-center gap-3"
              >
                <span className="text-xs font-medium text-slate-500 sm:text-sm">
                  {day.label}
                </span>

                <div
                  role="img"
                  aria-label={`${day.date}: ${
                    day.completed
                      ? 'Completed'
                      : day.isFuture
                        ? 'Upcoming'
                        : 'Not completed'
                  }`}
                  className={`flex aspect-square w-full max-w-14 items-center justify-center rounded-full text-lg font-bold sm:text-xl ${
                    day.completed
                      ? 'bg-violet-600 text-white'
                      : day.isFuture
                        ? 'bg-slate-100 text-slate-300'
                        : 'bg-slate-200 text-slate-500'
                  } ${
                    day.isToday
                      ? 'ring-2 ring-violet-400 ring-offset-2'
                      : ''
                  }`}
                >
                  {day.completed
                    ? '✓'
                    : day.isFuture
                      ? ''
                      : ''}
                </div>

                {day.isToday && (
                  <span className="text-[10px] font-medium text-violet-600 sm:text-xs">
                    Today
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="mt-6 flex flex-wrap justify-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-600" />
              Completed
            </span>

            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              Not completed
            </span>

            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-100" />
              Upcoming
            </span>
          </div>
        </div>
      </div>

      {/* Streak challenge */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
        <div className="flex items-center gap-4">
          <div
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-3xl"
          >
            🎁
          </div>

          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              30-Day Streak Challenge
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Stay consistent and reach your goal.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="text-xl font-bold text-violet-600">
            {challengeDays} / {CHALLENGE_GOAL} days
          </p>

          <span className="text-sm font-semibold text-violet-600">
            {percentage}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="30-day streak challenge"
          aria-valuenow={challengeDays}
          aria-valuemin={0}
          aria-valuemax={CHALLENGE_GOAL}
          aria-valuetext={`${challengeDays} of ${CHALLENGE_GOAL} days completed`}
          className="mt-3 h-3 overflow-hidden rounded-full bg-violet-100"
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-violet-500 to-indigo-600 transition-all duration-500"
            style={{
              width: `${percentage}%`,
            }}
          />
        </div>

        <p className="mt-4 text-sm text-slate-500">
          {remainingDays === 0
            ? 'Challenge completed! Great work!'
            : `${remainingDays} more ${
                remainingDays === 1 ? 'day' : 'days'
              } to reach your goal.`}
        </p>
      </div>
    </section>
  );
}
