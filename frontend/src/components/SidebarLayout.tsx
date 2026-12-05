import type { ReactNode } from 'react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';

type SidebarLayoutProps = {
  children: ReactNode;
  className: string;
  showHeader?: boolean;
};

export default function SidebarLayout({
  children,
  className,
  showHeader = false,
}: SidebarLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row md:overflow-hidden">
      <Sidebar />

      <main className={`min-w-0 flex-1 md:overflow-y-auto ${className}`}>

        {showHeader && <Header />}

        {children}
      </main>
    </div>
  );
}
