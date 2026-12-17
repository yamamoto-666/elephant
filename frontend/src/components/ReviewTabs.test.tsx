import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import ReviewTabs from './ReviewTabs';
import type { ReviewType } from '@/types/review';

const tabs = [
  { label: 'All', value: 'all' },
  { label: 'Mistakes', value: 'mistakes' },
  { label: 'Bookmarks', value: 'bookmarks' },
] satisfies { label: string; value: ReviewType }[];

describe('ReviewTabs', () => {
  it('renders all three review tabs', () => {
    render(
      <ReviewTabs activeTab="all" onTabChange={vi.fn()} />
    );

    expect(screen.getAllByRole('button')).toHaveLength(3);

    for (const tab of tabs) {
      expect(
        screen.getByRole('button', { name: tab.label })
      ).toBeInTheDocument();
    }
  });

  it.each(tabs)(
    'marks only $label as selected',
    ({ value }) => {
      render(
        <ReviewTabs activeTab={value} onTabChange={vi.fn()} />
      );

      for (const tab of tabs) {
        expect(
          screen.getByRole('button', { name: tab.label })
        ).toHaveAttribute(
          'aria-pressed',
          String(tab.value === value)
        );
      }
    }
  );

  it.each(tabs)(
    'calls onTabChange with $value when $label is clicked',
    async ({ label, value }) => {
      const user = userEvent.setup();
      const onTabChange = vi.fn();

      render(
        <ReviewTabs
          activeTab={value === 'all' ? 'mistakes' : 'all'}
          onTabChange={onTabChange}
        />
      );

      await user.click(
        screen.getByRole('button', { name: label })
      );

      expect(onTabChange).toHaveBeenCalledTimes(1);
      expect(onTabChange).toHaveBeenCalledWith(value);
    }
  );

  it('updates the selected tab when props change', () => {
    const onTabChange = vi.fn();

    const { rerender } = render(
      <ReviewTabs activeTab="all" onTabChange={onTabChange} />
    );

    rerender(
      <ReviewTabs
        activeTab="bookmarks"
        onTabChange={onTabChange}
      />
    );

    expect(
      screen.getByRole('button', { name: 'All' })
    ).toHaveAttribute('aria-pressed', 'false');

    expect(
      screen.getByRole('button', { name: 'Bookmarks' })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(onTabChange).not.toHaveBeenCalled();
  });

  it('keeps the selected state controlled by the parent', async () => {
    const user = userEvent.setup();
    const onTabChange = vi.fn();

    render(
      <ReviewTabs activeTab="all" onTabChange={onTabChange} />
    );

    await user.click(
      screen.getByRole('button', { name: 'Mistakes' })
    );

    expect(onTabChange).toHaveBeenCalledWith('mistakes');

    expect(
      screen.getByRole('button', { name: 'All' })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', { name: 'Mistakes' })
    ).toHaveAttribute('aria-pressed', 'false');
  });
});
