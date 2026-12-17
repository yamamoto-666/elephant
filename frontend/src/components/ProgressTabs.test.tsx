import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import ProgressTabs from './ProgressTabs';
import type { ProgressResponse } from '@/types/progress';

const progress = {
  total_xp: 500,
  level: 3,
  completed_lessons: 4,
  average_score: 80,
  course_progress: [
    {
      course_id: 1,
      title: 'Basic English',
      total_lessons: 10,
      completed_lessons: 4,
      progress_percentage: 40,
    },
  ],
  learning_activity: [],
  study_streak: 5,
} satisfies ProgressResponse;

describe('ProgressTabs', () => {
  it('renders all three navigation buttons', () => {
    render(<ProgressTabs progress={progress} />);

    for (const name of [
      'Overview', 'Learning', 'Study streak',
    ]) {
      expect(
        screen.getByRole('button', { name })
      ).toBeInTheDocument();
    }
  });

  it('selects overview by default', () => {
    render(<ProgressTabs progress={progress} />);

    expect(
      screen.getByRole('button', { name: 'Overview' })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('heading', { name: 'Course Progress' })
    ).toBeInTheDocument();
  });

  it('passes course progress data to the overview panel', () => {
    render(<ProgressTabs progress={progress} />);

    expect(
      screen.getByRole('heading', { name: 'Basic English' })
    ).toBeInTheDocument();

    expect(screen.getByText('40%')).toBeInTheDocument();
  });

  it('switches to the learning activity panel', async () => {
    const user = userEvent.setup();

    render(<ProgressTabs progress={progress} />);

    await user.click(
      screen.getByRole('button', { name: 'Learning' })
    );

    expect(
      screen.getByRole('heading', { name: 'Learning Activity' })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', { name: 'Course Progress' })
    ).not.toBeInTheDocument();
  });

  it('switches to the study streak panel', async () => {
    const user = userEvent.setup();

    render(<ProgressTabs progress={progress} />);

    await user.click(
      screen.getByRole('button', { name: 'Study streak' })
    );

    expect(
      screen.getByRole('heading', { name: 'Study Streak' })
    ).toBeInTheDocument();

    expect(
      screen.getByText('5', { exact: true })
    ).toHaveTextContent('5 days');
  });

  it('marks only the selected navigation button as pressed', async () => {
    const user = userEvent.setup();

    render(<ProgressTabs progress={progress} />);

    await user.click(
      screen.getByRole('button', { name: 'Learning' })
    );

    expect(
      screen.getByRole('button', { name: 'Learning' })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', { name: 'Overview' })
    ).toHaveAttribute('aria-pressed', 'false');

    expect(
      screen.getByRole('button', { name: 'Study streak' })
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('returns to overview after switching tabs', async () => {
    const user = userEvent.setup();

    render(<ProgressTabs progress={progress} />);

    await user.click(
      screen.getByRole('button', { name: 'Learning' })
    );

    await user.click(
      screen.getByRole('button', { name: 'Overview' })
    );

    expect(
      screen.getByRole('heading', { name: 'Course Progress' })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', { name: 'Learning Activity' })
    ).not.toBeInTheDocument();
  });

  it('associates navigation buttons with the content panel', () => {
    render(<ProgressTabs progress={progress} />);

    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAttribute(
        'aria-controls', 'progress-panel'
      );
    }

    expect(
      document.getElementById('progress-panel')
    ).toBeInTheDocument();
  });
});
