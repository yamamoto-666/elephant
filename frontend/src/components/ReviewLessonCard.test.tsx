import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';

import ReviewLessonCard from './ReviewLessonCard';
import type { ReviewType } from '@/types/review';

type Props = ComponentProps<typeof ReviewLessonCard>;

const lesson = {
  lesson_id: 42,
  lesson_title: 'Greetings',
  course_id: 1,
  course_title: 'Basic English',
  total_questions: 12,
  mistakes_count: 8,
  bookmarks_count: 5,
  question_ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  mistake_question_ids: [1, 2, 3, 4, 5, 6, 7, 8],
  bookmark_question_ids: [8, 9, 10, 11, 12],
} satisfies Props['lesson'];

function renderCard(overrides: Partial<Props> = {}) {
  const onStart = vi.fn();

  const result = render(
    <ReviewLessonCard
      lesson={lesson}
      reviewType="all"
      isStarting={false}
      disabled={false}
      onStart={onStart}
      {...overrides}
    />
  );

  return { ...result, onStart };
}

const reviewCases = [
  { type: 'all', count: 12 },
  { type: 'mistakes', count: 8 },
  { type: 'bookmarks', count: 5 },
] satisfies { type: ReviewType; count: number }[];

describe('ReviewLessonCard', () => {
  it('renders the course and lesson titles', () => {
    renderCard();

    expect(screen.getByText('Basic English'))
      .toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Greetings' })
    ).toBeInTheDocument();
  });

  it('renders mistake and bookmark counts', () => {
    renderCard();

    expect(screen.getByText('8 Mistakes'))
      .toBeInTheDocument();

    expect(screen.getByText('5 Bookmarks'))
      .toBeInTheDocument();
  });

  it.each(reviewCases)(
    'renders $count questions for $type review',
    ({ type, count }) => {
      renderCard({ reviewType: type });

      expect(screen.getByText(`${count} questions`))
        .toBeInTheDocument();
    }
  );

  it('enables the start button when review is available', () => {
    renderCard();

    expect(
      screen.getByRole('button', { name: 'Start Review' })
    ).toBeEnabled();
  });

  it('calls onStart with the correct lesson ID', async () => {
    const user = userEvent.setup();
    const { onStart } = renderCard();

    await user.click(
      screen.getByRole('button', { name: 'Start Review' })
    );

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledWith(42);
  });

  it('disables the button while starting a review', () => {
    renderCard({ isStarting: true });

    expect(
      screen.getByRole('button', { name: 'Starting...' })
    ).toBeDisabled();
  });

  it('disables the button when explicitly disabled', () => {
    renderCard({ disabled: true });

    expect(
      screen.getByRole('button', { name: 'Start Review' })
    ).toBeDisabled();
  });

  it('disables the button when no review questions exist', () => {
    renderCard({
      lesson: {
        ...lesson,
        total_questions: 0,
        mistakes_count: 0,
        bookmarks_count: 0,
        question_ids: [],
        mistake_question_ids: [],
        bookmark_question_ids: [],
      },
    });

    expect(screen.getByText('0 questions'))
      .toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Start Review' })
    ).toBeDisabled();
  });

  it('disables review when the selected type has no questions', () => {
    renderCard({
      reviewType: 'bookmarks',
      lesson: {
        ...lesson,
        total_questions: 8,
        bookmarks_count: 0,
        question_ids: lesson.mistake_question_ids,
        bookmark_question_ids: [],
      },
    });

    expect(screen.getByText('0 questions'))
      .toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Start Review' })
    ).toBeDisabled();
  });

  it('does not call onStart when the button is disabled', async () => {
    const user = userEvent.setup();
    const { onStart } = renderCard({ disabled: true });

    await user.click(
      screen.getByRole('button', { name: 'Start Review' })
    );

    expect(onStart).not.toHaveBeenCalled();
  });
});
