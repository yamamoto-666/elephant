
'use client';

import { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import type {
  LearningActivity as LearningActivityData,
} from '@/types/progress';

type LearningActivityProps = {
  activity: LearningActivityData[];
};

type ActivityMetric = 'completed_quizzes' | 'xp_earned';

export default function LearningActivity({
  activity,
}: LearningActivityProps) {
  const [metric, setMetric] =
    useState<ActivityMetric>('completed_quizzes');

  const total = activity.reduce(
    (sum, day) => sum + day[metric],
    0
  );

  const metricLabel =
    metric === 'completed_quizzes'
      ? 'Completed Quizzes'
      : 'XP Earned';

  return (
    <section aria-label="Learning activity">
      <h2 className="text-xl font-semibold text-slate-900">
        Learning Activity
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        Track your learning activity over the last 7 days.
      </p>

      {/* Metric selecting */}
      <div
        role="group"
        aria-label="Learning activity metric"
        className="mt-6 flex flex-wrap gap-2"
      >
        <button
          type="button"
          aria-pressed={metric === 'completed_quizzes'}
          onClick={() => setMetric('completed_quizzes')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 ${
            metric === 'completed_quizzes'
              ? 'bg-violet-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-violet-100'
          }`}
        >
          Completed Quizzes
        </button>

        <button
          type="button"
          aria-pressed={metric === 'xp_earned'}
          onClick={() => setMetric('xp_earned')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 ${
            metric === 'xp_earned'
              ? 'bg-violet-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-violet-100'
          }`}
        >
          XP Earned
        </button>
      </div>

      {/* Total activity */}
      <div
        className="mt-6"
        aria-live="polite"
        aria-atomic="true"
      >
        <p className="text-sm text-slate-500">
          {metricLabel} (Last 7 Days)
        </p>

        <p className="mt-1 text-3xl font-bold text-violet-600">
          {total}
          {metric === 'xp_earned' ? ' XP' : ''}
        </p>
      </div>

      {/* Activity chart */}
      {activity.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">
          No learning activity yet.
        </p>
      ) : (
        <div className="mt-6 h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={activity}
              accessibilityLayer
              title={`Learning activity: ${metricLabel}`}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />

              <XAxis
                dataKey="date"
                tick={{ fontSize: 12 }}
                tickFormatter={(date: unknown) =>
                  typeof date === 'string'
                    ? date.slice(5)
                    : String(date ?? '')
                }
              />

              <YAxis
                allowDecimals={false}
                domain={[0, 'auto']}
                tick={{ fontSize: 12 }}
                width={40}
              />

              <Tooltip />

              <Bar
                dataKey={metric}
                name={metricLabel}
                fill="#7c3aed"
                radius={[6, 6, 0, 0]}
                maxBarSize={48}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
