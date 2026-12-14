import type { ReviewType, ReviewLessonsResponse, ReviewStartResponse } from '@/types/review';

import type { BookmarksResponse, BookmarkMutationResponse } from '@/types/bookmark';

import type { QuizActiveResponse, QuizSessionResponse,} from '@/types/quiz';

import type { ProgressResponse } from '@/types/progress';


//APIの接続先URLを組み立てる
export function apiUrl(path: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error('NEXT_PUBLIC_API_BASE_URLが設定されていません。');
  }

  const base = baseUrl.replace(/\/+$/, '');
  const cleanPath = path.replace(/^\/+/, '');

  return `${base}/${cleanPath}`;
}

export async function getCsrfToken(): Promise<string> {
  //laravel にcsrf用のcookieを発行してもらう
  const response = await fetch(apiUrl('/sanctum/csrf-cookie'), {
    headers: {
      Accept: 'application/json',
    },
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(
      `CSRFトークンを取得できませんでした (HTTP${response.status})`,
    );
  }

  //ブラウザに保存されたcookieトークンを探す
  const tokenCookie = document.cookie
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith('XSRF-TOKEN='));

  if(!tokenCookie) {
    throw new Error ('CSRFトークンのCookieが見つかりません');
  }

  //cookie名を取り除き、URLエンコードされた値を元に戻す
  return decodeURIComponent(tokenCookie.slice('XSRF-TOKEN='.length));
}

//復習レッスン一覧を取得
export async function getReviewLessons (
  signal?: AbortSignal
): Promise<ReviewLessonsResponse> {
  const response = await fetch(
    apiUrl('/api/reviews/lessons'),
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal,
    }
  );

  if (response.status === 401) {
    throw new Error(
      'Please log in to review your questions.'
    );
  }

  if (!response.ok) {
    throw new Error(
      'Failed to load review lessons.'
    );
  }

  return response.json();
}

//復習クイズを開始
export async function startReviewQuiz(
  lessonId: number,
  type: ReviewType = 'all'
): Promise<ReviewStartResponse> {
  const csrfToken = await getCsrfToken();

  const response = await fetch(
    apiUrl(`api/reviews/lessons/${lessonId}/start`),
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': csrfToken,
      },
      body: JSON.stringify({
        type,
      }),
    }
  );

  if (response.status === 401) {
    throw new Error(
      'Please log in to start a review.'
    );
  }

  if (response.status === 419) {
    throw new Error(
      'Your session has expired. Please try again.'
    );
  }

  if (response.status === 422) {
    const data = await response.json();

    throw new Error(
      data.message || 'No questions available for review.'
    );
  }

  if (!response.ok) {
    throw new Error(
      'Failed to start the review quiz.'
    );
  }

  return response.json();
}


// ブックマーク一覧を取得
export async function getBookmarks(
  signal?: AbortSignal
): Promise<BookmarksResponse | null> {
  const response = await fetch(
    apiUrl('/api/bookmarks/questions'),
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal,
    }
  );

  // 未ログインの場合
  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      'Failed to load bookmarks.'
    );
  }

  return response.json();
}


// ブックマークを登録・解除
export async function updateBookmark(
  questionId: number,
  shouldBookmark: boolean
): Promise<BookmarkMutationResponse> {
  const csrfToken = await getCsrfToken();

  const response = await fetch(
    apiUrl(`/api/questions/${questionId}/bookmark`),
    {
      method: shouldBookmark ? 'POST' : 'DELETE',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-XSRF-TOKEN': csrfToken,
      },
    }
  );

  if (response.status === 401) {
    throw new Error(
      'Please log in to bookmark questions.'
    );
  }

  if (response.status === 419) {
    throw new Error(
      'Your session has expired. Please try again.'
    );
  }

  if (!response.ok) {
    throw new Error(
      'Failed to update bookmark.'
    );
  }

  return response.json();
}

//進行中の通常クイズを取得
export async function getActiveQuiz(
  lessonId: number,
  signal?: AbortSignal
): Promise<QuizActiveResponse> {
  const response = await fetch(
    apiUrl(`/api/lessons/${lessonId}/quiz/active`),
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal,
    }
  );

  if (response.status === 401) {
    throw new Error(
      'Please log in to continue your quiz'
    );
  }

  if (!response.ok) {
    throw new Error(
      `Failed to load active quiz. (HTTP ${response.status})`
    );
  }

  return response.json();
}

// クイズの進行状況を取得
export async function getQuizSession(
  quizResultId: number,
  signal?: AbortSignal
): Promise<QuizSessionResponse> {
  const response = await fetch(
    apiUrl(`/api/quiz-results/${quizResultId}/session`),
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal,
    }
  );

  if (response.status === 401) {
    throw new Error(
      'Please log in to continue your quiz.'
    );
  }

  if (response.status === 403) {
    throw new Error(
      'You cannot access this quiz.'
    );
  }

  if (response.status === 422) {
    throw new Error(
      'This quiz is no longer in progress.'
    );
  }

  if (!response.ok) {
    throw new Error(
      `Failed to load quiz session. (HTTP ${response.status})`
    );
  }

  return response.json();
}


// 学習進捗を取得
export async function getProgress(
  signal?: AbortSignal
): Promise<ProgressResponse | null> {
  // ブラウザのタイムゾーンを取得
  const timezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  // クエリパラメータを生成
  const params = new URLSearchParams({
    timezone,
  });

  const response = await fetch(
    apiUrl(`/api/progress?${params.toString()}`),
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal,
    }
  );

  // 未ログインの場合
  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      `Failed to load progress. (HTTP ${response.status})`
    );
  }

  return response.json();
}
