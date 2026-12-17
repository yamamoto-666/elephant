import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import CourseProgress from './CourseProgress';
import type { ProgressResponse } from '@/types/progress';

const course = {
  course_id: 1,
  title: 'Basic English',
  total_lessons: 10,
  completed_lessons: 4,
  progress_percentage: 40,
} satisfies ProgressResponse['course_progress'][number];

describe('CourseProgress', () => {
  it('renders the course progress heading', () => {
    render(<CourseProgress courses={[course]} />);

    expect(
      screen.getByRole('heading', {
        name: 'Course Progress',
      })
    ).toBeInTheDocument();
  });

  it('renders an empty state when no courses exist', () => {
    render(<CourseProgress courses={[]} />);

    expect(
      screen.getByText('No course progress yet.')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('progressbar')
    ).not.toBeInTheDocument();
  });

  it('renders the course title and completed lessons', () => {
    render(<CourseProgress courses={[course]} />);

    expect(
      screen.getByRole('heading', {
        name: 'Basic English',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('4 of 10 lessons completed')
    ).toBeInTheDocument();
  });

  it('renders the percentage and accessible progress bar', () => {
    render(<CourseProgress courses={[course]} />);

    expect(screen.getByText('40%')).toBeInTheDocument();

    const progressbar = screen.getByRole('progressbar', {
      name: 'Basic English progress',
    });

    expect(progressbar).toHaveAttribute('aria-valuenow', '40');
    expect(progressbar).toHaveAttribute('aria-valuemin', '0');
    expect(progressbar).toHaveAttribute('aria-valuemax', '100');
  });

  it('renders the in-progress status', () => {
    render(<CourseProgress courses={[course]} />);

    expect(
      screen.getByText('In progress')
    ).toBeInTheDocument();
  });

  it('renders the not-started status', () => {
    render(
      <CourseProgress
        courses={[{
          ...course,
          completed_lessons: 0,
          progress_percentage: 0,
        }]}
      />
    );

    expect(screen.getByText('Not started')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('renders the completed status', () => {
    render(
      <CourseProgress
        courses={[{
          ...course,
          completed_lessons: 10,
          progress_percentage: 100,
        }]}
      />
    );

    expect(
      screen.getByText('Course completed')
    ).toBeInTheDocument();

    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it.each([
    { input: -10, expected: 0 },
    { input: 150, expected: 100 },
  ])(
    'clamps $input percent to $expected percent',
    ({ input, expected }) => {
      render(
        <CourseProgress
          courses={[{
            ...course,
            progress_percentage: input,
          }]}
        />
      );

      expect(
        screen.getByText(`${expected}%`)
      ).toBeInTheDocument();

      expect(
        screen.getByRole('progressbar')
      ).toHaveAttribute('aria-valuenow', String(expected));
    }
  );

  it('renders multiple courses independently', () => {
    render(
      <CourseProgress
        courses={[
          course,
          {
            course_id: 2,
            title: 'Intermediate English',
            total_lessons: 20,
            completed_lessons: 10,
            progress_percentage: 50,
          },
        ]}
      />
    );

    expect(
      screen.getAllByRole('progressbar')
    ).toHaveLength(2);

    expect(
      screen.getByRole('progressbar', {
        name: 'Basic English progress',
      })
    ).toHaveAttribute('aria-valuenow', '40');

    expect(
      screen.getByRole('progressbar', {
        name: 'Intermediate English progress',
      })
    ).toHaveAttribute('aria-valuenow', '50');
  });
});
