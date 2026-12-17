import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ProgressStats from './ProgressStats';
import type { ProgressResponse } from '@/types/progress';

const progress = {
  total_xp: 12500,
  level: 8,
  completed_lessons: 1200,
  average_score: 85,
  course_progress: [],
  learning_activity: [],
  study_streak: 5,
} satisfies ProgressResponse;

describe('ProgressStats', () => {
  it('renders the learning statistics region', () => {
    render(<ProgressStats progress={progress} />);

    expect(
      screen.getByRole('region', {
        name: 'Learning statistics',
      })
    ).toBeInTheDocument();
  });

  it('renders all statistic labels', () => {
    render(<ProgressStats progress={progress} />);

    expect(screen.getByText('Total XP')).toBeInTheDocument();
    expect(screen.getByText('Current Level')).toBeInTheDocument();
    expect(screen.getByText('Completed Lessons')).toBeInTheDocument();
    expect(screen.getByText('Average Score')).toBeInTheDocument();
  });

  it('formats total XP with thousands separators', () => {
    render(<ProgressStats progress={progress} />);

    expect(screen.getByText('12,500')).toBeInTheDocument();
  });

  it('renders the current level', () => {
    render(<ProgressStats progress={progress} />);

    expect(screen.getByText('8', { exact: true })).toBeInTheDocument();
  });

  it('formats completed lessons with thousands separators', () => {
    render(<ProgressStats progress={progress} />);

    expect(screen.getByText('1,200')).toBeInTheDocument();
  });

  it('renders the average score as a percentage', () => {
    render(<ProgressStats progress={progress} />);

    expect(screen.getByText('85%')).toBeInTheDocument();
  });

  it('renders initial learning statistics', () => {
    render(
      <ProgressStats
        progress={{
          ...progress,
          total_xp: 0,
          level: 1,
          completed_lessons: 0,
          average_score: 0,
        }}
      />
    );

    expect(screen.getAllByText('0', { exact: true })).toHaveLength(2);
    expect(screen.getByText('1', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });
});
