'use client';

import { Suspense, useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import SidebarLayout from '@/components/SidebarLayout';
import {
  apiUrl,
  getCsrfToken,
  getBookmarks,
  updateBookmark,
  getActiveQuiz,
  getQuizSession,
 } from '@/lib/api';
import BookmarkButton from '@/components/BookmarkButton';
import type { QuizSessionResponse } from '@/types/quiz';

type LessonQuestionsResponse = {
  data: {
    id: number;
    question_text: string;
    question_type: string;
    question_number: number;
    answers: {
      id: number;
      answer_text: string;
    }[];
  }[];
};

type QuizFinishResponse = {
  message: string;
  quiz_result: {
    id: number;
    status: 'completed';
    total_questions: number;
    correct_count: number;
    wrong_count: number;
    score: number;
    xp_earned: number;
    completed_at: string;
  };
};

function LessonQuizContent({
  id,
  reviewId,
 }: {
  id: string;
  reviewId: string | null;
 }) {
  // ログイン済みのとき、クイズ1回分の「整理番号」を保持する（未ログインは null）
  const router = useRouter();
  const [quizResultId, setQuizResultId] = useState<number | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswerId, setSelectedAnswerId] = useState<number | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredQuestionIds, setAnsweredQuestionIds] =
    useState<number[]>([]);
  const [isCorrect, setIsCorrect] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [answerError, setAnswerError] = useState('');

  //クイズ終了処理の状態を管理
  const [isFinishing, setIsFinishing] = useState(false);
  const [finishError, setFinishError] = useState('');
  const [finishedResult, setFinishedResult] =
  useState<QuizFinishResponse['quiz_result'] | null>(null);

  const [apiQuestions, setApiQuestions] = useState<LessonQuestionsResponse['data']>([]);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'notFound' | 'error'>(
    'loading',
  );

  const [retryCount, setRetryCount] = useState(0);


// ブックマークの状態管理
const [bookmarkedQuestionIds, setBookmarkedQuestionIds] =
  useState<number[]>([]);
const [canBookmark, setCanBookmark] =
  useState(false);
const [isBookmarkLoading, setIsBookmarkLoading] =
  useState(true);
const [isBookmarkUpdating, setIsBookmarkUpdating] =
  useState(false);
const [bookmarkError, setBookmarkError] =
  useState('');
const bookmarkUpdatingRef = useRef(false);

// 問題の取得・クイズ開始・途中再開
useEffect(() => {
  const controller = new AbortController();
  const signal = controller.signal;

  async function initializeQuiz() {
    try {
      // ① ログイン状態の確認
      const userResponse = await fetch(
        apiUrl('/api/user'),
        {
          credentials: 'include',
          headers: {
            Accept: 'application/json',
          },
          cache: 'no-store',
          signal,
        }
      );

      if (
        !userResponse.ok &&
        userResponse.status !== 401
      ) {
        throw new Error(
          `Failed to check authentication. (HTTP ${userResponse.status})`
        );
      }

      const isAuthenticated = userResponse.ok;

      //復習クイズかどうか判定
      const isReview = reviewId !== null;

      //復習セッションを保持
      let reviewSession: QuizSessionResponse | null = null;

      if (isReview) {
        //復習クイズはログイン日っsう
        if (!isAuthenticated) {
          throw new Error(
            'Please log in to start a review.'
          );
        }

        //復習IDを検証
        const parsedReviewId = Number(reviewId);

        if (
            !/^[1-9]\d*$/.test(reviewId) ||
            !Number.isSafeInteger(parsedReviewId)
          ) {
            throw new Error('Invalid review ID.');
          }

          // 復習セッションを取得
          reviewSession = await getQuizSession(
            parsedReviewId,
            signal
          );

          // クイズ種別とレッスンIDを検証
          if (
            reviewSession.quiz_type !== 'review' ||
            reviewSession.lesson_id !== Number(id)
          ) {
            throw new Error('Invalid review session.');
          }
        }

      // ② クイズ種別に応じて問題取得APIを切り替える
      const questionsEndpoint = reviewSession
        ? `/api/quiz-results/${reviewSession.quiz_result_id}/questions`
        : `/api/lessons/${id}/questions`;

      const questionsResponse = await fetch(
        apiUrl(questionsEndpoint),
        {
          credentials: 'include',
          headers: {
            Accept: 'application/json',
          },
          cache: 'no-store',
          signal,
        }
      );

      if (signal.aborted) return;

      if (questionsResponse.status === 404) {
        setLoadStatus('notFound');
        return;
      }

      if (!questionsResponse.ok) {
        throw new Error(
          'Failed to load questions.'
        );
      }

      const questionsResult: LessonQuestionsResponse =
        await questionsResponse.json();

      const questions = questionsResult.data;

      //復習セッションと出題問題の整合性を確認
      if (
        reviewSession &&
        (
          questions.length === 0 ||
          questions.length !== reviewSession.total_questions
        )
      ) {
        throw new Error('Invalid review questions.');
      }

      if (signal.aborted) return;

      // ③ 未ログイン・問題が存在しない場合
      if (!isAuthenticated || questions.length === 0) {
        setApiQuestions(questions);
        setQuizResultId(null);
        setCurrentQuestionIndex(0);
        setCorrectCount(0);
        setAnsweredQuestionIds([]);
        setSelectedAnswerId(null);
        setIsSubmitted(false);
        setIsCorrect(false);
        setLoadStatus('ready');
        return;
      }

      // ④ 進行中のクイズを確認
      let activeQuizId: number | null;

      if (reviewSession) {
        //復習開始APIで作成済みIDを使用
        activeQuizId = reviewSession.quiz_result_id;
      } else {
        //通常クイズの進行状況を確認
        const activeQuiz = await getActiveQuiz(
          Number(id),
          signal
        );

        activeQuizId = activeQuiz.quiz_result_id;
      }

      // ⑤ 進行中のクイズがなければ新規作成
      if (activeQuizId === null) {
        const csrfToken = await getCsrfToken();

        if (signal.aborted) return;

        const startResponse = await fetch(
          apiUrl(`/api/lessons/${id}/quiz/start`),
          {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              'X-XSRF-TOKEN': csrfToken,
            },
            signal,
          }
        );

        if (!startResponse.ok) {
          throw new Error(
            'Failed to start quiz.'
          );
        }

        const startResult: {
          quiz_result_id: number;
        } = await startResponse.json();

        activeQuizId = startResult.quiz_result_id;
      }

      // ⑥ クイズの進行状況を取得
      const session = reviewSession ?? await getQuizSession(
        activeQuizId,
        signal
      );

      // ⑦ 回答済みの問題IDを取得
      const restoredAnsweredIds = new Set(
        session.user_answers.map(
          (answer) => answer.question_id
        )
      );

      // ⑧ 最初の未回答問題を特定
      const nextQuestionIndex = questions.findIndex(
        (question) =>
          !restoredAnsweredIds.has(question.id)
      );

      if (signal.aborted) return;

      // ⑨ クイズ情報を復元
      setApiQuestions(questions);
      setQuizResultId(activeQuizId);
      setCorrectCount(session.correct_count);

      //回答済みの問題IDを復元
      setAnsweredQuestionIds(
        Array.from(restoredAnsweredIds)
      );

      if (nextQuestionIndex === -1) {
        // 全問回答済みで終了処理だけが残っている
        const lastQuestionIndex = questions.length - 1;

        const lastQuestion =
          questions[lastQuestionIndex];

        const lastAnswer = session.user_answers.find(
          (answer) =>
            answer.question_id === lastQuestion.id
        );

        setCurrentQuestionIndex(lastQuestionIndex);
        setSelectedAnswerId(
          lastAnswer?.answer_id ?? null
        );
        setIsCorrect(
          lastAnswer?.is_correct ?? false
        );
        setIsSubmitted(true);
      } else {
        // 未回答の問題から再開
        setCurrentQuestionIndex(nextQuestionIndex);
        setSelectedAnswerId(null);
        setIsSubmitted(false);
        setIsCorrect(false);
      }

      // ⑩ 初期化完了
      setLoadStatus('ready');

    } catch (error) {
      if (!signal.aborted) {
        console.error(
          'クイズの初期化に失敗しました',
          error
        );

        setLoadStatus('error');
      }
    }
  }

  void initializeQuiz();

  return () => controller.abort();

}, [id, reviewId, retryCount]);

  // 登録済みのブックマークを取得
  useEffect(() => {
    const controller = new AbortController();

    async function loadBookmarks() {
      try {
        const result = await getBookmarks(
          controller.signal
        );

        if (controller.signal.aborted) return;

        // 未ログインの場合
        if (result === null) {
          setCanBookmark(false);
          return;
        }

        // 登録済みの問題IDを保存
        setBookmarkedQuestionIds(
          result.bookmarks.map(
            (bookmark) => bookmark.question_id
          )
        );

        setCanBookmark(true);

      } catch (error) {
        if (controller.signal.aborted) return;

        setBookmarkError(
          error instanceof Error
            ? error.message
            : 'Failed to load bookmarks.'
        );

      } finally {
        if (!controller.signal.aborted) {
          setIsBookmarkLoading(false);
        }
      }
    }

    void loadBookmarks();

    return () => controller.abort();
  }, []);

  const currentQuestionNumber = currentQuestionIndex + 1;
  const totalQuestions = apiQuestions.length;

  // 回答済みの問題IDをSetに変換
  const answeredIdSet = new Set(answeredQuestionIds);

  // 回答済みの問題数
  const answeredCount = apiQuestions.filter(
    (question) => answeredIdSet.has(question.id)
  ).length;

  // 最初の未回答問題を特定
  const nextUnansweredIndex = apiQuestions.findIndex(
    (question) => !answeredIdSet.has(question.id)
  );

  // 全問回答済みか確認
  const isQuizComplete =
    totalQuestions > 0 &&
    nextUnansweredIndex === -1;

  // 正解率
  const accuracy =
    totalQuestions > 0
      ? Math.round((correctCount / totalQuestions) * 100)
      : 0;

  // クイズの進捗率
  const progress =
    totalQuestions > 0
      ? Math.round((answeredCount / totalQuestions) * 100)
      : 0;

  if (loadStatus === 'loading') {
    return <p className='p-6'>問題を読み込んでいます...</p>;
  }
  if (loadStatus === 'notFound') {
    return (
      <div className='p-6'>
        <h1 className='text-xl font-semibold'>このレッスンが見つかりません</h1>
        <Link href='/courses' className='mt-4 inline-block text-violet-700 underline'>
          コース一覧に戻る
        </Link>
      </div>
    );
  }

  if (loadStatus === 'error') {
    return (
      <div className='p-6'>
        <p role='alert'>問題を取得できませんでした</p>
        <button
          type='button'
          onClick={() => {
            setLoadStatus('loading');
            setRetryCount((count) => count + 1);
          }}
          className='mt-4 rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white hover:bg-violet-700 focus-visible:ring-violet-500 focus-visible:ring-offset-2'
        >
          もう一度読み込む
        </button>
      </div>
    );
  }

  const apiQuestion = apiQuestions[currentQuestionIndex];

  if (!apiQuestion) {
    return (
      <p className="p-6">
        このレッスンにはまだ問題がありません。
      </p>
    );
  }

  const isBookmarked = bookmarkedQuestionIds.includes(
    apiQuestion.id
);

  // ブックマークを登録・解除する
  async function handleToggleBookmark() {
    if (
      !canBookmark ||
      isBookmarkLoading ||
      bookmarkUpdatingRef.current
    ) {
      return;
    }

    const questionId = apiQuestion.id;

    bookmarkUpdatingRef.current = true;
    setIsBookmarkUpdating(true);
    setBookmarkError('');

    try {
      const result = await updateBookmark(
        questionId,
        !isBookmarked
      );

      setBookmarkedQuestionIds((currentIds) => {
        if (result.is_bookmarked) {
          // 重複登録を防止
          return currentIds.includes(questionId)
            ? currentIds
            : [...currentIds, questionId];
        }

        // 登録解除
        return currentIds.filter(
          (id) => id !== questionId
        );
      });

    } catch (error) {
      setBookmarkError(
        error instanceof Error
          ? error.message
          : 'Failed to update bookmark.'
      );

    } finally {
      bookmarkUpdatingRef.current = false;
      setIsBookmarkUpdating(false);
    }
  }


  async function checkAnswer() {
    if (selectedAnswerId === null || isChecking || isSubmitted) {
      return;
    }

    setIsChecking(true);
    setAnswerError('');

    try {
      const csrfToken = await getCsrfToken();

      // ログイン済みで挑戦記録があれば、履歴を保存するAPIを使う
      const hasQuizResult = quizResultId !== null;

      const endpoint = hasQuizResult
        ? `/api/quiz-results/${quizResultId}/answers`
        : `/api/questions/${apiQuestion.id}/answer`;

      const body = hasQuizResult
        ? { question_id: apiQuestion.id, answer_id: selectedAnswerId }
        : { answer_id: selectedAnswerId };

      const response = await fetch(apiUrl(endpoint), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-XSRF-TOKEN': csrfToken,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      // Laravelから採点結果を受け取る
      const result: { is_correct: boolean } = await response.json();

      setIsCorrect(result.is_correct);

      if (result.is_correct) {
        setCorrectCount((count) => count + 1);
      }

      // 回答済みの問題IDを保存
      setAnsweredQuestionIds((currentIds) =>
        currentIds.includes(apiQuestion.id)
          ? currentIds
          : [...currentIds, apiQuestion.id]
      );

      setIsSubmitted(true);
    } catch (error) {
      console.error('回答の送信に失敗しました', error);
      setAnswerError('回答を送信できませんでした。もう一度お試しください。');
    } finally {
      setIsChecking(false);
    }
  }

  //クイズ終了APIを呼び出す
  async function handleFinishQuiz() {
    //終了処理を実行できる状態を確認
    if (
    quizResultId === null ||
    isFinishing ||
    finishedResult !== null ||
    !isSubmitted ||
    !isQuizComplete
  ) {
    return;
  }

    setIsFinishing(true);
    setFinishError('');

    try {
      const csrfToken = await getCsrfToken();

      const response = await fetch(
        apiUrl(`/api/quiz-results/${quizResultId}/finish`),
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-XSRF-TOKEN': csrfToken,
          },
        }
      );

      if(!response.ok) {
        const errorData = await response.json().catch(() => null);

        throw new Error(
          errorData?.message || `HTTP ${response.status}`
        );
      }

      //laravelから正式なクイズ結果を受け取る
      const result: QuizFinishResponse = await response.json();

      //クイズ結果をstateに保存
      setFinishedResult(result.quiz_result);

      //新しいページに遷移する
      router.replace(`/quiz-results/${result.quiz_result.id}`);

    } catch(error) {
      setFinishError(
        error instanceof Error
        ? error.message
        : 'クイズを終了できませんでした。'
      );
    } finally {
      setIsFinishing(false);
    }
  }

  return (
    <div className='mx-auto max-w-3xl'>
      <Link
        href={reviewId !== null ? '/review' : '/courses'}
        className='inline-flex items-center text-sm font-medium text-slate-500 transition-colors hover:text-violet-600'
      >
        {reviewId !== null ? '← Back to Review' : '← Back to Courses'}
      </Link>

      <section className='mt-6 rounded-3xl border border-slate-200 bg-white px-6 py-8 shadow-sm sm:px-10 sm:py-10'>
        {/* ヘッダー */}
        <div className='flex items-center justify-between gap-4'>
          <div>
            <p className='text-xs font-semibold uppercase tracking-widest text-violet-600'>
              Elephant · {reviewId !== null ? 'Review Quiz' : 'English Quiz'}
            </p>

            <h1 className='mt-2 text-2xl font-bold tracking-tight'>
              Question {currentQuestionNumber}
              <span className='text-slate-400'> / {totalQuestions}</span>
            </h1>
          </div>

          <span className='rounded-full bg-violet-50 px-4 py-2 text-sm font-bold text-violet-700'>
            {progress}%
          </span>
        </div>

      {/* ブックマークボタン */}
      {canBookmark && (
        <div className="mt-4 flex justify-end">
          <BookmarkButton
            isBookmarked={isBookmarked}
            isUpdating={isBookmarkUpdating}
            disabled={isBookmarkLoading}
            onToggle={handleToggleBookmark}
          />
        </div>
      )}

      {/* ブックマークエラー */}
      {bookmarkError && (
        <p
          role="alert"
          className="mt-3 text-sm text-red-600"
        >
          {bookmarkError}
        </p>
      )}


        {/* 進捗バー */}
        <div
          role='progressbar'
          aria-label='Quiz progress'
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className='mt-5 h-2.5 overflow-hidden rounded-full bg-slate-200'
        >
          <div
            className='h-full rounded-full bg-violet-600 transition-all duration-300'
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* 問題文 */}
        <div className='mt-12 text-center'>
          <p className='text-xs font-semibold uppercase tracking-widest text-slate-400'>
            Choose the correct answer
          </p>

          <h2 className='mt-4 text-2xl font-bold tracking-tight sm:text-3xl'>
            {apiQuestion.question_text}
          </h2>
        </div>

        {/* 選択肢 */}
        <div className='mx-auto mt-10 max-w-xl space-y-3'>
          {apiQuestion.answers.map((option, index) => (
            <button
              key={option.id}
              type='button'
              disabled={isSubmitted || isChecking}
              onClick={() => setSelectedAnswerId(option.id)}
              aria-pressed={selectedAnswerId === option.id}
              className={`flex min-h-20 w-full items-center gap-4 rounded-2xl border-2 px-5 py-4 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:cursor-default ${
                selectedAnswerId === option.id
                  ? 'border-violet-500 bg-violet-50'
                  : 'border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50/40'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  selectedAnswerId === option.id
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {String.fromCharCode(65 + index)}
              </span>

              <span className='flex-1 text-base font-semibold text-slate-800'>
                {option.answer_text}
              </span>

              {selectedAnswerId === option.id && (
                <span aria-hidden='true' className='font-bold text-violet-600'>
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>

        {/* 回答結果・ボタン */}
        <div className='mx-auto mt-8 max-w-xl'>
          {isSubmitted && (
            <p
              aria-live='polite'
              className={`mb-5 rounded-xl px-5 py-4 text-sm font-semibold ${
                isCorrect ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {isCorrect ? 'Correct! Great job!' : 'Incorrect. Keep practicing!'}
            </p>
          )}

          {answerError && (
            <p role='alert' className='mb-4 text-sm text-red-700'>
              {answerError}
            </p>
          )}

          <button
            type='button'
            disabled={selectedAnswerId === null || isSubmitted || isChecking}
            onClick={checkAnswer}
            className='w-full rounded-xl bg-violet-600 px-8 py-4 font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
          >
            {isChecking ? 'Checking...' : 'Check Answer →'}
          </button>
          {isSubmitted && !isQuizComplete && (
            <button
              type='button'
              onClick={() => {
                if (nextUnansweredIndex === -1) return;

                setCurrentQuestionIndex(nextUnansweredIndex);
                setSelectedAnswerId(null);
                setIsSubmitted(false);
                setIsCorrect(false);
                setAnswerError('');
              }}
              className='mt-4 w-full rounded-xl border border-violet-200 bg-white px-6 py-3 font-semibold text-violet-700 hover:bg-violet-50'
            >
              Next Question →
            </button>
          )}

          {isSubmitted && isQuizComplete && (
            <div className='mt-4 text-center'>
              <p className='mt-4 text-center font-semibold text-violet-700'>
                All questions answered! Score: {correctCount} / {totalQuestions} ({accuracy}%)
              </p>

              {quizResultId === null && (
              <button
                type='button'
                onClick={() => {
                  setCurrentQuestionIndex(0);
                  setSelectedAnswerId(null);
                  setIsSubmitted(false);
                  setIsCorrect(false);
                  setCorrectCount(0);
                  setAnsweredQuestionIds([]);
                  setAnswerError('');
                }}
                className='mt-4 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white hover:bg-violet-700'
              >
                Try Again
              </button>
              )}
            </div>
          )}

          {/* クイズ終了エラー */}

          {finishError && (
            <p
              role='alert'
              className='mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700'
            >
              {finishError}
            </p>
          )}

          {/* クイズ終了ボタン */}
          {isSubmitted &&
            isQuizComplete &&
            quizResultId !== null &&
            finishedResult === null && (
            <button
              type='button'
              onClick={handleFinishQuiz}
              disabled={isFinishing}
              className='mt-4 w-full rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50'
            >
              {isFinishing ? 'Finishing...' : 'Finish Quiz →'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

// Suspenseでクイズ画面を囲む
function LessonQuizRoute() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();

  const reviewId = searchParams.get('reviewId');

  return (
     <LessonQuizContent
        key={`${id}-${reviewId ?? 'normal'}`}
        id={id}
        reviewId={reviewId}
    />
  );
}

export default function LessonQuizPage() {
  return (
    <SidebarLayout className='bg-slate-50 px-4 py-8 text-slate-900 sm:px-8'>
      <Suspense fallback={<p className='p-6 text-gray-500'>Loading quiz...</p>}>
        <LessonQuizRoute />
      </Suspense>
    </SidebarLayout>
  );
}