'use client';

import { useState } from 'react';
import Link from 'next/link';
import type {
   QuizResultData,
   QuizNavigation,
  } from '@/types/quiz';

// クイズ結果画面が受け取るデータの型
type QuizResultProps = {
  result: QuizResultData;
  navigation:QuizNavigation;
};

// クイズ結果画面
export default function QuizResult({ result, navigation }: QuizResultProps) {

  // 現在開いている回答詳細のID
  const [expandedAnswerId, setExpandedAnswerId] =
    useState<number | null>(null);

  //復習クイズかどうか判定
  const isReviewMode = result.quiz_type === 'review';

  // 正解率を百分率で計算
  const accuracy =
    result.total_questions > 0
      ? Math.round((result.correct_count / result.total_questions) * 100)
      : 0;

  // Reviewの開閉処理
  function toggleReview(answerId: number) {
    setExpandedAnswerId((currentId) =>
      currentId === answerId ? null : answerId
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 text-slate-900">

      {/* クイズ完了メッセージ */}
      <div className="text-center">
        <div className="text-7xl">👑</div>

        <h1 className="mt-4 text-4xl font-bold text-slate-900">
          Great job!
        </h1>

        <p className="mt-2 text-2xl font-bold text-slate-900">
          {isReviewMode
            ? 'You completed the review.'
            : 'You completed the lesson.'
          }
        </p>
      </div>

      {/* 成績カード */}
      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">

        {/* 正解数 */}
        <div className="rounded-xl bg-slate-100 p-6 text-center">
          <h2 className="text-lg font-bold">
            Correct Answers
          </h2>

          <p className="mt-4 text-3xl font-bold text-green-600">
            {result.correct_count}/{result.total_questions}
          </p>
        </div>

        {/* 不正解数 */}
        <div className="rounded-xl bg-slate-100 p-6 text-center">
          <h2 className="text-lg font-bold">
            Incorrect Answers
          </h2>

          <p className="mt-4 text-3xl font-bold text-red-600">
            {result.wrong_count}/{result.total_questions}
          </p>
        </div>

        {/* 正解率 */}
        <div className="rounded-xl bg-slate-100 p-6 text-center">
          <h2 className="text-lg font-bold">
            Accuracy
          </h2>

          <p className="mt-4 text-3xl font-bold text-violet-600">
            {accuracy}%
          </p>
        </div>

        {/* 獲得XP */}
        <div className="rounded-xl bg-slate-100 p-6 text-center">
          <h2 className="text-lg font-bold">
            XP Earned
          </h2>

          <p className="mt-4 text-3xl font-bold text-violet-600">
            +{result.xp_earned} XP
          </p>
        </div>

      </div>

      {/* 回答履歴 */}
      <section className="mt-12">

        <h2 className="text-2xl font-bold">
          Review your answers
        </h2>

        <div className="mt-6 space-y-4">

          {result.user_answers.map((userAnswer) => (
            <div
              key={userAnswer.id}
              className="rounded-xl border border-slate-200 p-5"
            >

              <div className="flex items-center gap-4">

                {/* 正解・不正解アイコン */}
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg font-bold ${
                    userAnswer.is_correct
                      ? 'bg-green-100 text-green-600'
                      : 'bg-red-100 text-red-600'
                  }`}
                >
                  {userAnswer.is_correct ? '✓' : '✕'}
                </span>

                {/* 問題文 */}
                <p className="flex-1 font-medium text-slate-900">
                  Q{userAnswer.question.order_number}.{' '}
                  {userAnswer.question.question_text}
                </p>

                {/* 不正解の場合のみReviewボタンを表示 */}
                {!userAnswer.is_correct && (
                  <button
                    type="button"
                    onClick={() => toggleReview(userAnswer.id)}
                    aria-expanded={
                      expandedAnswerId === userAnswer.id
                    }
                    className="shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    {expandedAnswerId === userAnswer.id
                      ? 'Close'
                      : 'Review'}
                  </button>
                )}

              </div>

              {/* 回答詳細 */}
              {!userAnswer.is_correct &&
                expandedAnswerId === userAnswer.id && (

                  <div className="mt-4 rounded-lg bg-slate-100 p-4">

                    {/* ユーザーが選択した回答 */}
                    <div>
                      <h3 className="font-semibold">
                        Your answer
                      </h3>

                      <p className="mt-2 font-medium text-red-600">
                        ✕ {userAnswer.answer.answer_text}
                      </p>
                    </div>

                    {/* 正解の選択肢 */}
                    <div className="mt-4 border-t border-slate-200 pt-4">

                      <h3 className="font-semibold">
                        Correct answer
                      </h3>

                      {userAnswer.question.correct_answers.map(
                        (correctAnswer) => (
                          <p
                            key={correctAnswer.id}
                            className="mt-2 font-medium text-green-600"
                          >
                            ✓ {correctAnswer.answer_text}
                          </p>
                        )
                      )}

                    </div>

                    {/* 解説文 */}
                    {userAnswer.question.explanation && (

                      <div className="mt-4 border-t border-slate-200 pt-4">

                        <h3 className="font-semibold">
                          Explanation
                        </h3>

                        <p className="mt-2 leading-relaxed text-slate-700">
                          {userAnswer.question.explanation}
                        </p>

                      </div>
                    )}

                  </div>
                )}

            </div>
          ))}

        </div>
      </section>
      {/* 画面遷移ボタン */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4">
        {/* コース詳細画面へ戻る */}
        <Link
          href={
            isReviewMode
              ? '/review'
              : `/courses/${navigation.course_id}`
          }
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-6 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-100"
        >
          {isReviewMode
            ? '← Back to Review'
            : '← Back to Course'}
        </Link>

        {/* 次のレッスンが存在する場合のみ表示する */}
        {!isReviewMode && navigation.next_lesson_id !== null && (
          <Link
            href={`/lessons/${navigation.next_lesson_id}/quiz`}
            className='ml-auto inline-flex items-center gap-2 rounded-lg bg-violet-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-violet-700'
          >
            Next Lesson →
          </Link>
        )}
      </div>
    </div>
  );
}