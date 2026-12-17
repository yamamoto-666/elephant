import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ComponentProps } from 'react';

import CourseCard from './CourseCard';

const props = {
  id: 42,
  title: 'Basic English',
  level: 'Beginner',
  lessonCount: 10,
} satisfies ComponentProps<typeof CourseCard>;

describe('CourseCard', () => {
  it('renders the course title', () => {
    render(<CourseCard {...props} />);

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Basic English',
      })
    ).toBeInTheDocument();
  });

  it('renders the course level', () => {
    render(<CourseCard {...props} />);

    expect(
      screen.getByText(props.level)
    ).toBeInTheDocument();
  });

  it('renders the lesson count', () => {
    render(<CourseCard {...props} />);

    expect(screen.getByText('10 lessons'))
      .toBeInTheDocument();
  });

  it('uses the singular form for one lesson', () => {
    render(<CourseCard {...props} lessonCount={1} />);

    expect(screen.getByText('1 lesson'))
      .toBeInTheDocument();
  });

  it('renders zero lessons correctly', () => {
    render(<CourseCard {...props} lessonCount={0} />);

    expect(screen.getByText('0 lessons'))
      .toBeInTheDocument();
  });

  it('links to the correct course detail page', () => {
    render(<CourseCard {...props} />);

    expect(screen.getByRole('link'))
      .toHaveAttribute('href', '/courses/42');

    expect(screen.getByText('View lessons'))
      .toBeInTheDocument();
  });

  it('renders the course image with alternative text', () => {
    render(
      <CourseCard
        {...props}
        image="/images/image13.png"
      />
    );

    expect(
      screen.getByRole('img', {
        name: 'Basic Englishのコース画像',
      })
    ).toBeInTheDocument();
  });

  it('renders a decorative fallback when no image is provided', () => {
    render(<CourseCard {...props} />);

    expect(screen.queryByRole('img'))
      .not.toBeInTheDocument();

    expect(
      screen.getByText('\u{1F4DA}')
    ).toHaveAttribute('aria-hidden', 'true');
  });
});
