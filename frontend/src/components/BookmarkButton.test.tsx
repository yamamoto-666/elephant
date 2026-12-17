import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';

import BookmarkButton from './BookmarkButton';

type Props = ComponentProps<typeof BookmarkButton>;

function renderButton(overrides: Partial<Props> = {}) {
  const onToggle = vi.fn();

  const result = render(
    <BookmarkButton
      isBookmarked={false}
      isUpdating={false}
      onToggle={onToggle}
      {...overrides}
    />
  );

  return { ...result, onToggle };
}

describe('BookmarkButton', () => {
  it('renders the save button for an unbookmarked question', () => {
    renderButton();

    const button = screen.getByRole('button', {
      name: 'Bookmark question',
    });

    expect(button).toHaveTextContent('Save');
    expect(button).toBeEnabled();
  });

  it('renders the saved state for a bookmarked question', () => {
    renderButton({ isBookmarked: true });

    expect(
      screen.getByRole('button', {
        name: 'Remove bookmark',
      })
    ).toHaveTextContent('Saved');
  });

  it.each([false, true])(
    'exposes aria-pressed for bookmark state %s',
    (isBookmarked) => {
      renderButton({ isBookmarked });

      expect(screen.getByRole('button'))
        .toHaveAttribute(
          'aria-pressed',
          String(isBookmarked)
        );
    }
  );

  it('calls onToggle when the save button is clicked', async () => {
    const user = userEvent.setup();
    const { onToggle } = renderButton();

    await user.click(
      screen.getByRole('button', {
        name: 'Bookmark question',
      })
    );

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('calls onToggle when removing a bookmark', async () => {
    const user = userEvent.setup();

    const { onToggle } = renderButton({
      isBookmarked: true,
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Remove bookmark',
      })
    );

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('renders a disabled saving state while updating', () => {
    renderButton({ isUpdating: true });

    const button = screen.getByRole('button');

    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('Saving...');
  });

  it('prevents toggle operations while updating', async () => {
    const user = userEvent.setup();

    const { onToggle } = renderButton({
      isUpdating: true,
    });

    await user.click(screen.getByRole('button'));

    expect(onToggle).not.toHaveBeenCalled();
  });

  it('prevents toggle operations when explicitly disabled', async () => {
    const user = userEvent.setup();

    const { onToggle } = renderButton({
      disabled: true,
    });

    expect(screen.getByRole('button')).toBeDisabled();

    await user.click(screen.getByRole('button'));

    expect(onToggle).not.toHaveBeenCalled();
  });

  it('updates bookmark presentation when props change', () => {
    const { rerender, onToggle } = renderButton();

    rerender(
      <BookmarkButton
        isBookmarked={true}
        isUpdating={false}
        onToggle={onToggle}
      />
    );

    const button = screen.getByRole('button', {
      name: 'Remove bookmark',
    });

    expect(button).toHaveTextContent('Saved');
    expect(button).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.queryByRole('button', {
        name: 'Bookmark question',
      })
    ).not.toBeInTheDocument();

    expect(onToggle).not.toHaveBeenCalled();
  });
});
