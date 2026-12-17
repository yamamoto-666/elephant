import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import FeatureCard from './FeatureCard';

const defaultProps = {
  icon: '\u{1F4DA}',
  title: 'Interactive Quizzes',
  description: 'Learn English through quizzes.',
};

const updatedProps = {
  icon: '\u{1F3AF}',
  title: 'Daily Goals',
  description: 'Build a daily learning habit.',
};

describe('FeatureCard', () => {
  it('renders the icon', () => {
    render(<FeatureCard {...defaultProps} />);

    expect(
      screen.getByText(defaultProps.icon)
    ).toBeInTheDocument();
  });

  it('renders the title as a heading', () => {
    render(<FeatureCard {...defaultProps} />);

    expect(
      screen.getByRole('heading', {
        level: 3,
        name: defaultProps.title,
      })
    ).toBeInTheDocument();
  });

  it('renders the description', () => {
    render(<FeatureCard {...defaultProps} />);

    expect(
      screen.getByText(defaultProps.description)
    ).toBeInTheDocument();
  });

  it('updates the displayed content when props change', () => {
    const { rerender } = render(
      <FeatureCard {...defaultProps} />
    );

    rerender(<FeatureCard {...updatedProps} />);

    expect(
      screen.getByRole('heading', {
        name: updatedProps.title,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText(updatedProps.description)
    ).toBeInTheDocument();

    expect(
      screen.getByText(updatedProps.icon)
    ).toBeInTheDocument();

    expect(
      screen.queryByText(defaultProps.title)
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText(defaultProps.description)
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText(defaultProps.icon)
    ).not.toBeInTheDocument();
  });
});
