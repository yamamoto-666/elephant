import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ComponentPropsWithoutRef } from 'react';

import Sidebar from './Sidebar';

vi.mock('@/components/AuthStatus', () => ({
  default: () => (
    <div data-testid="auth-status">Authentication</div>
  ),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    onClick,
    ...props
  }: ComponentPropsWithoutRef<'a'>) => (
    <a
      {...props}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
    >
      {children}
    </a>
  ),
}));

const navigationLinks = [
  { name: 'Home', href: '/' },
  { name: 'Courses', href: '/courses' },
  { name: 'Progress', href: '/progress' },
  { name: 'Review', href: '/review' },
];

describe('Sidebar', () => {
  it('renders the sidebar landmark', () => {
    render(<Sidebar />);

    expect(
      screen.getByRole('complementary')
    ).toBeInTheDocument();
  });

  it('renders the logo linking to the home page', () => {
    render(<Sidebar />);

    expect(
      screen.getByRole('link', {
        name: /Elephant ホーム/,
      })
    ).toHaveAttribute('href', '/');
  });

  it('starts with the mobile menu collapsed', () => {
    render(<Sidebar />);

    expect(
      screen.getByRole('button', {
        name: /メニュー/,
      })
    ).toHaveAttribute('aria-expanded', 'false');
  });

  it('associates the menu button with navigation', () => {
    render(<Sidebar />);

    const button = screen.getByRole('button', {
      name: /メニュー/,
    });

    expect(button).toHaveAttribute(
      'aria-controls',
      'sidebar-navigation'
    );

    expect(
      document.getElementById('sidebar-navigation')
    ).toBeInTheDocument();
  });

  it('opens the mobile menu when clicked', async () => {
    const user = userEvent.setup();

    render(<Sidebar />);

    await user.click(
      screen.getByRole('button', {
        name: /メニュー/,
      })
    );

    expect(
      screen.getByRole('button', {
        name: /閉じる/,
      })
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes the mobile menu when clicked again', async () => {
    const user = userEvent.setup();

    render(<Sidebar />);

    await user.click(
      screen.getByRole('button', {
        name: /メニュー/,
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: /閉じる/,
      })
    );

    expect(
      screen.getByRole('button', {
        name: /メニュー/,
      })
    ).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders all implemented navigation links', async () => {
    const user = userEvent.setup();

    render(<Sidebar />);

    await user.click(
      screen.getByRole('button', {
        name: /メニュー/,
      })
    );

    const navigation = screen.getByRole('navigation', {
      name: 'メインメニュー',
    });

    for (const link of navigationLinks) {
      expect(
        within(navigation).getByRole('link', {
          name: link.name,
        })
      ).toHaveAttribute('href', link.href);
    }
  });

  it('closes the mobile menu after selecting a link', async () => {
    const user = userEvent.setup();

    render(<Sidebar />);

    await user.click(
      screen.getByRole('button', {
        name: /メニュー/,
      })
    );

    await user.click(
      screen.getByRole('link', {
        name: 'Progress',
      })
    );

    expect(
      screen.getByRole('button', {
        name: /メニュー/,
      })
    ).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders upcoming features without navigation links', async () => {
    const user = userEvent.setup();

    render(<Sidebar />);

    await user.click(
      screen.getByRole('button', {
        name: /メニュー/,
      })
    );

    for (const name of [
      'Vocabulary',
      'Favorites',
      'Streak',
      'Settings',
    ]) {
      expect(
        screen.getByText(name)
      ).toBeInTheDocument();

      expect(
        screen.queryByRole('link', { name })
      ).not.toBeInTheDocument();
    }
  });

  it('renders the authentication component', () => {
    render(<Sidebar />);

    expect(
      screen.getByTestId('auth-status')
    ).toBeInTheDocument();
  });
});
