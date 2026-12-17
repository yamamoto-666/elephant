import { render, screen } from '@testing-library/react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import StudyStreak from './StudyStreak';
import type { ProgressResponse } from '@/types/progress';

const activity: ProgressResponse['learning_activity'] = [];

describe('StudyStreak', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(
      new Date('2026-12-17T12:00:00Z')
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the study streak heading', () => {
    render(<StudyStreak streak={12} activity={activity} />);

    expect(
      screen.getByRole('heading', {
        name: 'Study Streak',
      })
    ).toBeInTheDocument();
  });

  it('renders the current streak', () => {
    render(<StudyStreak streak={12} activity={activity} />);

    expect(
      screen.getByText('Current Streak')
    ).toBeInTheDocument();

    expect(
      screen.getByText('12', { exact: true })
    ).toHaveTextContent('12 days');
  });

  it('uses the singular form for a one-day streak', () => {
    render(<StudyStreak streak={1} activity={activity} />);

    expect(
      screen.getByText('day', { exact: true })
    ).toBeInTheDocument();
  });

  it('renders the initial learning message for a zero streak', () => {
    render(<StudyStreak streak={0} activity={activity} />);

    expect(
      screen.getByText('Start your learning journey today!')
    ).toBeInTheDocument();
  });

  it('renders the encouragement message for an active streak', () => {
    render(<StudyStreak streak={5} activity={activity} />);

    expect(
      screen.getByText('Keep the momentum going!')
    ).toBeInTheDocument();
  });

  it('renders all seven weekdays', () => {
    render(<StudyStreak streak={0} activity={activity} />);

    for (const day of [
      'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun',
    ]) {
      expect(screen.getByText(day)).toBeInTheDocument();
    }
  });

  it('renders zero completed days when activity is empty', () => {
    render(<StudyStreak streak={0} activity={activity} />);

    expect(
      screen.getByText('0/7 days')
    ).toBeInTheDocument();
  });

  it('marks the current day', () => {
    render(<StudyStreak streak={0} activity={activity} />);

    expect(screen.getByText('Today')).toBeInTheDocument();

    expect(
      screen.getByRole('img', {
        name: '2026-12-17: Not completed',
      })
    ).toBeInTheDocument();
  });

  it('marks past days without activity as not completed', () => {
    render(<StudyStreak streak={0} activity={activity} />);

    expect(
      screen.getByRole('img', {
        name: '2026-12-14: Not completed',
      })
    ).toBeInTheDocument();
  });

  it('marks future days as upcoming', () => {
    render(<StudyStreak streak={0} activity={activity} />);

    expect(
      screen.getByRole('img', {
        name: '2026-12-18: Upcoming',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('img', {
        name: '2026-12-20: Upcoming',
      })
    ).toBeInTheDocument();
  });

  it('renders the challenge progress and percentage', () => {
    render(<StudyStreak streak={15} activity={activity} />);

    const progressbar = screen.getByRole('progressbar', {
      name: '30-day streak challenge',
    });

    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(progressbar).toHaveAttribute('aria-valuenow', '15');
    expect(progressbar).toHaveAttribute('aria-valuemin', '0');
    expect(progressbar).toHaveAttribute('aria-valuemax', '30');
  });

  it('uses the singular form when one challenge day remains', () => {
    render(<StudyStreak streak={29} activity={activity} />);

    expect(
      screen.getByText('1 more day to reach your goal.')
    ).toBeInTheDocument();
  });

  it('renders the completed challenge message', () => {
    render(<StudyStreak streak={30} activity={activity} />);

    expect(screen.getByText('100%')).toBeInTheDocument();

    expect(
      screen.getByText('Challenge completed! Great work!')
    ).toBeInTheDocument();
  });

  it('caps challenge progress at thirty days', () => {
    render(<StudyStreak streak={45} activity={activity} />);

    expect(screen.getByText('100%')).toBeInTheDocument();

    expect(
      screen.getByRole('progressbar', {
        name: '30-day streak challenge',
      })
    ).toHaveAttribute('aria-valuenow', '30');
  });
});

describe('StudyStreak weekly learning activity', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const weeklyActivity = [
    { date: '2026-12-14', completed_quizzes: 2, xp_earned: 20 },
    { date: '2026-12-15', completed_quizzes: 0, xp_earned: 0 },
    { date: '2026-12-16', completed_quizzes: 3, xp_earned: 30 },
    { date: '2026-12-17', completed_quizzes: 1, xp_earned: 10 },
  ] satisfies ProgressResponse['learning_activity'];

  it('counts completed learning days in the current week', () => {
    render(
      <StudyStreak streak={2} activity={weeklyActivity} />
    );

    expect(screen.getByText('3/7 days')).toBeInTheDocument();

    for (const date of [
      '2026-12-14',
      '2026-12-16',
      '2026-12-17',
    ]) {
      expect(
        screen.getByRole('img', {
          name: `${date}: Completed`,
        })
      ).toBeInTheDocument();
    }
  });

  it('does not count days with zero completed quizzes', () => {
    render(
      <StudyStreak streak={2} activity={weeklyActivity} />
    );

    expect(
      screen.getByRole('img', {
        name: '2026-12-15: Not completed',
      })
    ).toBeInTheDocument();
  });

  it('ignores activity outside the current week', () => {
    render(
      <StudyStreak
        streak={2}
        activity={[
          ...weeklyActivity,
          {
            date: '2026-12-13',
            completed_quizzes: 5,
            xp_earned: 50,
          },
          {
            date: '2026-12-21',
            completed_quizzes: 3,
            xp_earned: 30,
          },
        ]}
      />
    );

    expect(screen.getByText('3/7 days')).toBeInTheDocument();

    expect(
      screen.queryByRole('img', {
        name: '2026-12-13: Completed',
      })
    ).not.toBeInTheDocument();
  });

  it('does not mark future dates as completed', () => {
    render(
      <StudyStreak
        streak={2}
        activity={[
          ...weeklyActivity,
          {
            date: '2026-12-18',
            completed_quizzes: 2,
            xp_earned: 20,
          },
        ]}
      />
    );

    expect(screen.getByText('3/7 days')).toBeInTheDocument();

    expect(
      screen.getByRole('img', {
        name: '2026-12-18: Upcoming',
      })
    ).toBeInTheDocument();
  });

  it('counts duplicate activity dates only once', () => {
    render(
      <StudyStreak
        streak={2}
        activity={[
          ...weeklyActivity,
          {
            date: '2026-12-14',
            completed_quizzes: 1,
            xp_earned: 10,
          },
        ]}
      />
    );

    expect(screen.getByText('3/7 days')).toBeInTheDocument();
  });
});
