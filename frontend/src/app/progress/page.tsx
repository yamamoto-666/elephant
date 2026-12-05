'use client';

import { useEffect, useState } from 'react';
import SidebarLayout from '@/components/SidebarLayout';
import type { ProgressResponse } from '@/types/progress';
import ProgressStats from '@/components/ProgressStats';
import ProgressTabs from '@/components/ProgressTabs';

export default function ProgressPage() {
    const [progress, setProgress] = useState<ProgressResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();

        async function fetchProgress() {
            try {
                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/progress`,
                    {
                        method: 'GET',
                        credentials: 'include',
                        headers: {
                            Accept: 'application/json',
                        },
                        signal: controller.signal,
                    }
                );

                if (response.status === 401) {
                    throw new Error('Please log in to view your progress.');
                }

                if (!response.ok) {
                    throw new Error('Failed to load your progress.');
                }

                const data: ProgressResponse = await response.json();

                setProgress(data);
            } catch (error) {
                if (controller.signal.aborted) return;

                setError(
                    error instanceof Error
                        ? error.message
                        : 'An unexpected error occurred.'
                );
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }

        fetchProgress();

        return () => controller.abort();
    }, []);

    return (
        <SidebarLayout className="bg-white" >
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

                {/* Page Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-slate-900">
                        Learning Progress
                    </h1>

                    <p className="mt-2 text-slate-500">
                        Track your achievements and keep moving forward.
                    </p>
                </div>

                {/* Loading */}
                {isLoading && (
                    <p className="text-slate-500">
                        Loading your progress...
                    </p>
                )}

                {/* Error */}
                {error && (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-600"
                    >
                        {error}
                    </div>
                )}

                {/* Progress Dashboard */}
                {!isLoading && !error && progress && (
                    <>
                        <ProgressStats progress={progress} />
                        <ProgressTabs progress={progress} />
                    </>
                )}

            </div>
        </SidebarLayout>
    );
}