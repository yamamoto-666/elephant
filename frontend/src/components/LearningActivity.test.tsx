import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

import LearningActivity from './LearningActivity';
import type { ProgressResponse } from '@/types/progress';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  BarChart: ({
    children,
    title,
  }: {
    children: ReactNode;
    title: string;
  }) => (
    <div role="img" aria-label={title}>
      {children}
    </div>
  ),
  Bar: ({ dataKey }: { dataKey: string }) => (
    <span data-testid="chart-metric" data-metric={dataKey} />
  ),
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}));

const activity = [
  { date: '2026-12-14', completed_quizzes: 2, xp_earned: 20 },
  { date: '2026-12-15', completed_quizzes: 0, xp_earned: 0 },
  { date: '2026-12-16', completed_quizzes: 3, xp_earned: 30 },
  { date: '2026-12-17', completed_quizzes: 5, xp_earned: 50 },
] satisfies ProgressResponse['learning_activity'];

describe('LearningActivity', () => {
  it('renders the learning activity region', () => {
    render(<LearningActivity activity={activity} />);

    expect(
      screen.getByRole('region', { name: 'Learning activity' })
    ).toBeInTheDocument();
  });

  it('renders both metric selection buttons', () => {
    render(<LearningActivity activity={activity} />);

    expect(
      screen.getByRole('button', { name: 'Completed Quizzes' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'XP Earned' })
    ).toBeInTheDocument();
  });

  it('selects completed quizzes by default', () => {
    render(<LearningActivity activity={activity} />);

    expect(
      screen.getByRole('button', { name: 'Completed Quizzes' })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('calculates the total completed quizzes', () => {
    render(<LearningActivity activity={activity} />);

    expect(
      screen.getByText('Completed Quizzes (Last 7 Days)')
    ).toBeInTheDocument();

    expect(screen.getByText('10', { exact: true }))
      .toBeInTheDocument();
  });

  it('calculates the total XP after changing metrics', async () => {
    const user = userEvent.setup();

    render(<LearningActivity activity={activity} />);

    await user.click(
      screen.getByRole('button', { name: 'XP Earned' })
    );

    expect(
      screen.getByText('XP Earned (Last 7 Days)')
    ).toBeInTheDocument();

    expect(screen.getByText('100 XP')).toBeInTheDocument();
  });

  it('updates the selected metric and chart configuration', async () => {
    const user = userEvent.setup();

    render(<LearningActivity activity={activity} />);

    expect(
      screen.getByTestId('chart-metric')
    ).toHaveAttribute('data-metric', 'completed_quizzes');

    await user.click(
      screen.getByRole('button', { name: 'XP Earned' })
    );

    expect(
      screen.getByRole('button', { name: 'XP Earned' })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', { name: 'Completed Quizzes' })
    ).toHaveAttribute('aria-pressed', 'false');

    expect(
      screen.getByTestId('chart-metric')
    ).toHaveAttribute('data-metric', 'xp_earned');
  });

  it('switches back to the completed quizzes metric', async () => {
    const user = userEvent.setup();

    render(<LearningActivity activity={activity} />);

    await user.click(
      screen.getByRole('button', { name: 'XP Earned' })
    );

    await user.click(
      screen.getByRole('button', { name: 'Completed Quizzes' })
    );

    expect(screen.getByText('10', { exact: true }))
      .toBeInTheDocument();

    expect(
      screen.queryByText('100 XP')
    ).not.toBeInTheDocument();
  });

  it('renders the empty state without a chart', () => {
    render(<LearningActivity activity={[]} />);

    expect(
      screen.getByText('No learning activity yet.')
    ).toBeInTheDocument();

    expect(screen.getByText('0', { exact: true }))
      .toBeInTheDocument();

    expect(
      screen.queryByTestId('chart-metric')
    ).not.toBeInTheDocument();
  });

  it('renders zero XP for empty activity', async () => {
    const user = userEvent.setup();

    render(<LearningActivity activity={[]} />);

    await user.click(
      screen.getByRole('button', { name: 'XP Earned' })
    );

    expect(screen.getByText('0 XP')).toBeInTheDocument();
  });
});
