import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Header from './Header';

vi.mock('@/components/AuthStatus', () => ({
  default: ({ variant }: { variant?: string }) => (
    <div data-testid="auth-status" data-variant={variant}>
      Authentication
    </div>
  ),
}));

describe('Header', () => {
  it('renders the header landmark', () => {
    render(<Header />);

    expect(
      screen.getByRole('banner')
    ).toBeInTheDocument();
  });

  it('renders the brand link to the home page', () => {
    render(<Header />);

    expect(
      screen.getByRole('link', {
        name: 'Elephant English',
      })
    ).toHaveAttribute('href', '/');
  });

  it('renders the main navigation', () => {
    render(<Header />);

    expect(
      screen.getByRole('navigation', {
        name: 'メインナビゲーション',
      })
    ).toBeInTheDocument();
  });

  it('renders the correct navigation links', () => {
    render(<Header />);

    const navigation = screen.getByRole('navigation');

    expect(
      within(navigation).getByRole('link', {
        name: 'Home',
      })
    ).toHaveAttribute('href', '/');

    expect(
      within(navigation).getByRole('link', {
        name: 'Courses',
      })
    ).toHaveAttribute('href', '/courses');
  });

  it('renders AI Chat without a navigation link', () => {
    render(<Header />);

    expect(screen.getByText('AI Chat'))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('link', {
        name: 'AI Chat',
      })
    ).not.toBeInTheDocument();
  });

  it('renders authentication using the header variant', () => {
    render(<Header />);

    expect(
      screen.getByTestId('auth-status')
    ).toHaveAttribute('data-variant', 'header');
  });
});
