import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import LessonItem from './LessonItem';
import type { Lesson, LessonStatus } from './LessonItem';

const lesson = {
  id: 42,
  title: 'Basic Greetings',
  status: 'available',
} satisfies Lesson;

function renderLesson(status: LessonStatus) {
  return render(
    <ul>
      <LessonItem
        number={3}
        lesson={{ ...lesson, status }}
      />
    </ul>
  );
}

describe('LessonItem', () => {
  it('renders a list item', () => {
    renderLesson('available');

    expect(
      screen.getByRole('listitem')
    ).toBeInTheDocument();
  });

  it('renders the lesson number and title', () => {
    renderLesson('available');

    expect(screen.getByText('Lesson 3')).toBeInTheDocument();
    expect(screen.getByText('Basic Greetings')).toBeInTheDocument();
  });

  it('renders a start link for an available lesson', () => {
    renderLesson('available');

    expect(
      screen.getByRole('link', { name: /Start/ })
    ).toBeInTheDocument();
  });

  it('links to the correct quiz URL', () => {
    renderLesson('available');

    expect(
      screen.getByRole('link', { name: /Start/ })
    ).toHaveAttribute('href', '/lessons/42/quiz');
  });

  it('renders the completed status', () => {
    renderLesson('completed');

    expect(
      screen.getByText(/Completed/)
    ).toBeInTheDocument();
  });

  it('renders a practice again link for a completed lesson', () => {
    renderLesson('completed');

    expect(
      screen.getByRole('link', { name: /Practice again/ })
    ).toHaveAttribute('href', '/lessons/42/quiz');
  });

  it('does not render a start link for a completed lesson', () => {
    renderLesson('completed');

    expect(
      screen.queryByRole('link', { name: /Start/ })
    ).not.toBeInTheDocument();
  });

  it('renders the locked status without a quiz link', () => {
    renderLesson('locked');

    expect(screen.getByText(/Locked/)).toBeInTheDocument();

    expect(
      screen.queryByRole('link')
    ).not.toBeInTheDocument();
  });

  it('updates the available actions when lesson status changes', () => {
    const { rerender } = renderLesson('available');

    rerender(
      <ul>
        <LessonItem
          number={3}
          lesson={{ ...lesson, status: 'completed' }}
        />
      </ul>
    );

    expect(
      screen.queryByRole('link', { name: /Start/ })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('link', { name: /Practice again/ })
    ).toBeInTheDocument();
  });
});
