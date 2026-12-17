import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ReviewStats from './ReviewStats';
import type { ReviewSummary } from '@/types/review';

const summary = {
  total_questions: 12,
  mistakes_count: 8,
  bookmarks_count: 6,
} satisfies ReviewSummary;

describe('ReviewStats', () => {
  it('renders all statistic labels', () => {
    render(<ReviewStats summary={summary} />);

    expect(
      screen.getByText('Total Questions')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Mistakes')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Bookmarks')
    ).toBeInTheDocument();
  });

  it('renders the total number of review questions', () => {
    render(<ReviewStats summary={summary} />);

    expect(
      screen.getByText('12', { exact: true })
    ).toBeInTheDocument();
  });

  it('renders the number of mistakes', () => {
    render(<ReviewStats summary={summary} />);

    expect(
      screen.getByText('8', { exact: true })
    ).toBeInTheDocument();
  });

  it('renders the number of bookmarks', () => {
    render(<ReviewStats summary={summary} />);

    expect(
      screen.getByText('6', { exact: true })
    ).toBeInTheDocument();
  });

  it('renders zero values for an empty summary', () => {
    render(
      <ReviewStats
        summary={{
          total_questions: 0,
          mistakes_count: 0,
          bookmarks_count: 0,
        }}
      />
    );

    expect(
      screen.getAllByText('0', { exact: true })
    ).toHaveLength(3);
  });

  it('updates the statistics when props change', () => {
    const { rerender } = render(
      <ReviewStats summary={summary} />
    );

    rerender(
      <ReviewStats
        summary={{
          total_questions: 20,
          mistakes_count: 14,
          bookmarks_count: 9,
        }}
      />
    );

    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();

    expect(
      screen.queryByText('12')
    ).not.toBeInTheDocument();
  });
});
