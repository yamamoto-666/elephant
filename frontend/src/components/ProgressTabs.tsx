
'use client';

import { useState } from 'react';
import CourseProgress from '@/components/CourseProgress';
import LearningActivity from '@/components/LearningActivity';
import StudyStreak from '@/components/StudyStreak';
import type { ProgressResponse } from '@/types/progress';

type ProgressTab = 'overview' | 'activity' | 'streak';

type ProgressTabsProps = {
  progress: ProgressResponse;
};

const tabs: { id: ProgressTab; label: string }[] = [
  {
    id: 'overview',
    label: 'Overview',
  },
  {
    id: 'activity',
    label: 'Learning',
  },
  {
    id: 'streak',
    label: 'Study streak',
  },
];

export default function ProgressTabs({
  progress,
}: ProgressTabsProps) {
  const [activeTab, setActiveTab] =
    useState<ProgressTab>('overview');

  return (
    <section className="mt-8">
      {/* Tab Navigation */}
      <div
        role="group"
        aria-label="Progress views"
        className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1.5"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            aria-controls="progress-panel"
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 whitespace-nowrap rounded-lg px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 ${
              activeTab === tab.id
                ? 'bg-white text-violet-600 shadow-sm'
                : 'text-slate-500 hover:bg-white/60 hover:text-violet-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div
        id="progress-panel"
        className={`mt-6 ${
          activeTab === 'streak'
            ? ''
            : 'rounded-2xl border border-slate-200 bg-white p-6'
        }`}
      >
        {activeTab === 'overview' && (
          <CourseProgress
            courses={progress.course_progress}
          />
        )}

        {activeTab === 'activity' && (
          <LearningActivity
            activity={progress.learning_activity}
          />
        )}

        {activeTab === 'streak' && (
          <StudyStreak
            streak={progress.study_streak}
            activity={progress.learning_activity}
          />
        )}
      </div>
    </section>
  );
}
