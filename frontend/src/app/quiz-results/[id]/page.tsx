'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import SidebarLayout from '@/components/SidebarLayout';
import QuizResult from '@/components/QuizResult';
import { apiUrl } from '@/lib/api';
import type { QuizResultResponse } from '@/types/quiz';


function QuizResultContent() {
  const { id } = useParams<{ id: string }>();

  //apiレスポンス全体を保存する
  const [data, setData] =
    useState<QuizResultResponse | null>(null);

  const [loadStatus, setLoadStatus] =
    useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();

    async function fetchQuizResult() {
      setLoadStatus('loading');

      try {
        const response = await fetch(
          apiUrl(`/api/quiz-results/${id}`),
          {
            method: 'GET',
            credentials: 'include',
            headers: {
              Accept: 'application/json',
            },
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const responseData: QuizResultResponse =
          await response.json();

        //クイズ結果と画面遷移情報を保存
        setData(responseData);
        setLoadStatus('ready');
      } catch (error) {
        if (controller.signal.aborted) return;

        console.error(
          'Filed to fetch quiz result',
          error
        );

        setLoadStatus('error');
      }
    }

    fetchQuizResult();

    return () => controller.abort();
  }, [id]);

  if (loadStatus === 'loading') {
    return (
      <p className="py-10 text-center text-slate-500">
        Loading quiz result...
      </p>
    );
  }

  if (loadStatus === 'error' || data === null) {
    return (
      <p className='py-10 text-center text-red-600'>
        Failed to load quiz result.
      </p>
    );
  }

  return (
    <QuizResult
      result={data.quiz_result}
      navigation={data.navigation}
    />
  );
}

export default function QuizResultPage() {
  return (
    <SidebarLayout className='bg-white px-4 py-8 sm:px-8'>
      <Suspense fallback={<p>Loading...</p>}>
        <QuizResultContent />
      </Suspense>
    </SidebarLayout>
  );
}