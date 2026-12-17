import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import SidebarLayout from './SidebarLayout';

vi.mock('@/components/Sidebar', () => ({
  default: () => <aside>Sidebar</aside>,
}));

vi.mock('@/components/Header', () => ({
  default: () => <header>Header</header>,
}));

describe('SidebarLayout', () => {
  it('always renders the sidebar', () => {
    render(
      <SidebarLayout className="p-6">
        <p>Page content</p>
      </SidebarLayout>
    );

    expect(
      screen.getByRole('complementary')
    ).toHaveTextContent('Sidebar');
  });

  it('renders children inside the main landmark', () => {
    render(
      <SidebarLayout className="p-6">
        <h1>Learning Progress</h1>
      </SidebarLayout>
    );

    const main = screen.getByRole('main');

    expect(
      within(main).getByRole('heading', {
        name: 'Learning Progress',
      })
    ).toBeInTheDocument();
  });

  it('does not render the header by default', () => {
    render(
      <SidebarLayout className="p-6">
        <p>Page content</p>
      </SidebarLayout>
    );

    expect(
      screen.queryByText('Header', { exact: true })
    ).not.toBeInTheDocument();
  });

  it('renders the header when showHeader is enabled', () => {
    render(
      <SidebarLayout
        className="p-6"
        showHeader={true}
      >
        <p>Page content</p>
      </SidebarLayout>
    );

    expect(
      within(screen.getByRole('main'))
        .getByText('Header', { exact: true })
    ).toBeInTheDocument();
  });

  it('applies the provided className to the main element', () => {
    render(
      <SidebarLayout className="p-6 bg-slate-50">
        <p>Page content</p>
      </SidebarLayout>
    );

    expect(screen.getByRole('main'))
      .toHaveClass('p-6', 'bg-slate-50');
  });
});
