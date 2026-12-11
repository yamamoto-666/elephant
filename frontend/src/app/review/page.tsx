'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import SidebarLayout from '@/components/SidebarLayout';
import ReviewStats from '@/components/ReviewStats';
import ReviewTabs from '@/components/ReviewTabs';
import ReviewLessonCard from '@/components/ReviewLessonCard';
import { getReviewLessons, startReviewQuiz } from '@/lib/api';

import type {
  ReviewType,
  ReviewLessonsResponse,
} from '@/types/review';

export default function ReviewPage() {
  const [reviews, setReviews] =
    useState<ReviewLessonsResponse | null>(null);

  const [activeTab, setActiveTab] =
    useState<ReviewType>('all');

  const [isLoading, setIsLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [startingLessonId, setStartingLessonId] =
  useState<number | null>(null);

  const router = useRouter();

  const [startError, setStartError] =
    useState<string | null>(null);

  const startingRef = useRef(false);

  // 復習対象をAPIから取得
  useEffect(() => {
    const controller = new AbortController();

    async function fetchReviews() {
      try {
        const data = await getReviewLessons(
          controller.signal
        );

        setReviews(data);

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

    fetchReviews();

    return () => controller.abort();
  }, []);

  // 選択中のタブに応じて絞り込む
  const filteredLessons =
    reviews?.lessons.filter((lesson) => {
      switch (activeTab) {
        case 'mistakes':
          return lesson.mistakes_count > 0;

        case 'bookmarks':
          return lesson.bookmarks_count > 0;

        default:
          return lesson.total_questions > 0;
      }
    }) ?? [];

  // 復習開始処理は次の工程で実装
    async function handleStartReview(lessonId: number) {
      //重複防止
      if (startingRef.current) {
        return;
      }

      startingRef.current = true;
      setStartingLessonId(lessonId);
      setStartError(null);

    try {
      //laravelの復習開始APIを実行
      const result = await startReviewQuiz(
        lessonId,
        activeTab
      );

      //復習クイズ画面へ遷移
      router.push(
        `/lessons/${lessonId}/quiz?reviewId=${result.quiz_result_id}`
      );
    } catch (error) {
      setStartError(
        error instanceof Error
          ? error.message
          : 'Failed to start review.'
      );

      startingRef.current = false;
      setStartingLessonId(null);
    }
  }

  return (
    <SidebarLayout className="bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Review
          </h1>

          <p className="mt-2 text-slate-500">
            Practice your mistakes and bookmarked questions.
          </p>
        </div>

        {/* Loading */}
        {isLoading && (
          <p className="text-slate-500">
            Loading your review questions...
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

        {/* Review Dashboard */}
        {!isLoading && !error && reviews && (
          <>
            <ReviewStats summary={reviews.summary} />

            <ReviewTabs
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />

            {startError && (
              <div
                role="alert"
                className='mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-600'
              >
                {startError}
              </div>
            )}

            {/* Empty State */}
            {filteredLessons.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-12 text-center">
                <h2 className="text-lg font-semibold text-slate-900">
                  No questions to review
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Complete quizzes or bookmark questions
                  to start reviewing.
                </p>
              </div>
            )}

            {/* Review Lessons */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {filteredLessons.map((lesson) => (
                <ReviewLessonCard
                  key={lesson.lesson_id}
                  lesson={lesson}
                  reviewType={activeTab}
                  isStarting={startingLessonId === lesson.lesson_id}
                  disabled={startingLessonId !== null}
                  onStart={handleStartReview}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </SidebarLayout>
  );
}
