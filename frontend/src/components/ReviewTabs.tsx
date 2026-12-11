
'use client';

import type { ReviewType } from '@/types/review';

type ReviewTabsProps = {
  activeTab: ReviewType;
  onTabChange: (tab: ReviewType) => void;
};

const tabs: {
  label: string;
  value: ReviewType;
}[] = [
  { label: 'All', value: 'all' },
  { label: 'Mistakes', value: 'mistakes' },
  { label: 'Bookmarks', value: 'bookmarks' },
];

export default function ReviewTabs({
  activeTab,
  onTabChange,
}: ReviewTabsProps) {
  return (
    <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={activeTab === tab.value}
          onClick={() => onTabChange(tab.value)}
          className={`border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            activeTab === tab.value
              ? 'border-violet-600 text-violet-600'
              : 'border-transparent text-slate-500 hover:text-violet-600'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
