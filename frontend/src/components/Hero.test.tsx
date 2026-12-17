import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Hero from './Hero';

describe('Hero', () => {
  it('renders the hero image with alternative text', () => {
    render(<Hero />);

    expect(
      screen.getByRole('img', {
        name: 'Elephant Hero',
      })
    ).toBeInTheDocument();
  });

  it('renders the start learning link', () => {
    render(<Hero />);

    expect(
      screen.getByRole('link', {
        name: 'Start Learning',
      })
    ).toBeInTheDocument();
  });

  it('links to the courses page', () => {
    render(<Hero />);

    expect(
      screen.getByRole('link', {
        name: 'Start Learning',
      })
    ).toHaveAttribute('href', '/courses');
  });
});
