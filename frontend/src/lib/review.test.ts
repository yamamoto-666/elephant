import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  getReviewLessons,
  startReviewQuiz,
} from '@/lib/api';

import type {
  ReviewLessonsResponse,
  ReviewStartResponse,
} from '@/types/review';

const reviewLessonsData = {
  summary: {
    total_questions: 0,
    mistakes_count: 0,
    bookmarks_count: 0,
  },
  lessons: [],
} satisfies ReviewLessonsResponse;

const reviewStartData = {
  message: 'Review quiz started.',
  quiz_result_id: 10,
  quiz_type: 'review',
  total_questions: 5,
} satisfies ReviewStartResponse;

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

function mockCsrfSuccess() {
  document.cookie = 'XSRF-TOKEN=test-token; path=/';

  fetchMock.mockResolvedValueOnce(
    new Response(null, { status: 204 })
  );
}

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  vi.stubEnv(
    'NEXT_PUBLIC_API_BASE_URL',
    'http://localhost:8000'
  );

  document.cookie =
    'XSRF-TOKEN=; Max-Age=0; path=/';
});

afterEach(() => {
  document.cookie =
    'XSRF-TOKEN=; Max-Age=0; path=/';

  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('getReviewLessons', () => {
  it('returns review lessons on success', async () => {
    const data = reviewLessonsData;

    fetchMock.mockResolvedValue(jsonResponse(data));

    await expect(getReviewLessons()).resolves.toEqual(
      data
    );
  });

  it('throws an error on HTTP 401', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({}, 401)
    );

    await expect(getReviewLessons()).rejects.toThrow(
      'Please log in to review your questions.'
    );
  });

  it('throws an error on HTTP 500', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({}, 500)
    );

    await expect(getReviewLessons()).rejects.toThrow(
      'Failed to load review lessons.'
    );
  });

  it('sends the correct GET request', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValue(
      jsonResponse(reviewLessonsData)
    );

    await getReviewLessons(controller.signal);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://localhost:8000/api/reviews/lessons',
      {
        method: 'GET',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
        signal: controller.signal,
      }
    );
  });

  it('propagates network errors', async () => {
    const error = new TypeError('Failed to fetch');

    fetchMock.mockRejectedValue(error);

    await expect(getReviewLessons()).rejects.toBe(
      error
    );
  });
});

describe('startReviewQuiz', () => {
  it('returns the review quiz response', async () => {
    mockCsrfSuccess();

    const data = reviewStartData;

    fetchMock.mockResolvedValueOnce(
      jsonResponse(data, 201)
    );

    await expect(startReviewQuiz(1)).resolves.toEqual(
      data
    );
  });

  it('uses all as the default review type', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(reviewStartData, 201)
    );

    await startReviewQuiz(1);

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({ type: 'all' }),
      })
    );
  });

  it('sends the POST request with a CSRF token', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(reviewStartData, 201)
    );

    await startReviewQuiz(5, 'all');

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8000/sanctum/csrf-cookie',
      {
        headers: {
          Accept: 'application/json',
        },
        credentials: 'include',
      }
    );

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8000/api/reviews/lessons/5/start',
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': 'test-token',
        },
        body: JSON.stringify({
          type: 'all',
        }),
      }
    );
  });

  it('throws an error on HTTP 401', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({}, 401)
    );

    await expect(startReviewQuiz(1)).rejects.toThrow(
      'Please log in to start a review.'
    );
  });

  it('throws an error on HTTP 419', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({}, 419)
    );

    await expect(startReviewQuiz(1)).rejects.toThrow(
      'Your session has expired. Please try again.'
    );
  });

  it('uses the server message on HTTP 422', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        message: 'No review questions found.',
      }, 422)
    );

    await expect(startReviewQuiz(1)).rejects.toThrow(
      'No review questions found.'
    );
  });

  it('uses a fallback message on HTTP 422', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({}, 422)
    );

    await expect(startReviewQuiz(1)).rejects.toThrow(
      'No questions available for review.'
    );
  });

  it('throws an error on HTTP 500', async () => {
    mockCsrfSuccess();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({}, 500)
    );

    await expect(startReviewQuiz(1)).rejects.toThrow(
      'Failed to start the review quiz.'
    );
  });

  it('does not start a quiz when CSRF retrieval fails', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 500 })
    );

    await expect(startReviewQuiz(1)).rejects.toThrow(
      'CSRFトークンを取得できませんでした (HTTP500)'
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('startReviewQuiz review types', () => {
  it.each(['mistakes', 'bookmarks'] as const)(
    'sends the selected review type: %s',
    async (type) => {
      mockCsrfSuccess();

      fetchMock.mockResolvedValueOnce(
        jsonResponse(reviewStartData, 201)
      );

      await startReviewQuiz(5, type);

      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        'http://localhost:8000/api/reviews/lessons/5/start',
        expect.objectContaining({
          body: JSON.stringify({ type }),
        })
      );
    }
  );
});
