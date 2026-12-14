import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  getActiveQuiz,
  getQuizSession,
} from '@/lib/api';

import type {
  QuizActiveResponse,
  QuizSessionResponse,
} from '@/types/quiz';

const activeQuizData = {
  quiz_result_id: 10,
} satisfies QuizActiveResponse;

const quizSessionData = {
  quiz_result_id: 10,
  lesson_id: 5,
  quiz_type: 'normal',
  status: 'in_progress',
  total_questions: 10,
  answered_count: 3,
  correct_count: 2,
  wrong_count: 1,
  user_answers: [
    {
      question_id: 1,
      answer_id: 1,
      is_correct: true,
    },
    {
      question_id: 2,
      answer_id: 5,
      is_correct: true,
    },
    {
      question_id: 3,
      answer_id: 9,
      is_correct: false,
    },
  ],
} satisfies QuizSessionResponse;

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  vi.stubEnv(
    'NEXT_PUBLIC_API_BASE_URL',
    'http://localhost:8000'
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('getActiveQuiz', () => {
  it('returns the active quiz response', async () => {
    const data = activeQuizData;

    fetchMock.mockResolvedValue(
      jsonResponse(data)
    );

    await expect(
      getActiveQuiz(5)
    ).resolves.toEqual(data);
  });

  it('throws an error on HTTP 401', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({}, 401)
    );

    await expect(
      getActiveQuiz(5)
    ).rejects.toThrow(
      'Please log in to continue your quiz'
    );
  });

  it.each([403, 404, 500])(
    'throws an error on HTTP %i',
    async (status) => {
      fetchMock.mockResolvedValue(
        jsonResponse({}, status)
      );

      await expect(
        getActiveQuiz(5)
      ).rejects.toThrow(
        `Failed to load active quiz. (HTTP ${status})`
      );
    }
  );

  it('sends the correct GET request', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValue(
      jsonResponse(activeQuizData)
    );

    await getActiveQuiz(5, controller.signal);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://localhost:8000/api/lessons/5/quiz/active',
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

    await expect(
      getActiveQuiz(5)
    ).rejects.toBe(error);
  });
});

describe('getQuizSession', () => {
  it('returns the quiz session response', async () => {
    const data = quizSessionData;

    fetchMock.mockResolvedValue(
      jsonResponse(data)
    );

    await expect(
      getQuizSession(10)
    ).resolves.toEqual(data);
  });

  it('throws an error on HTTP 401', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({}, 401)
    );

    await expect(
      getQuizSession(10)
    ).rejects.toThrow(
      'Please log in to continue your quiz.'
    );
  });

  it('throws an error on HTTP 403', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({}, 403)
    );

    await expect(
      getQuizSession(10)
    ).rejects.toThrow(
      'You cannot access this quiz.'
    );
  });

  it('throws an error on HTTP 422', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({}, 422)
    );

    await expect(
      getQuizSession(10)
    ).rejects.toThrow(
      'This quiz is no longer in progress.'
    );
  });

  it.each([404, 500])(
    'throws an error on HTTP %i',
    async (status) => {
      fetchMock.mockResolvedValue(
        jsonResponse({}, status)
      );

      await expect(
        getQuizSession(10)
      ).rejects.toThrow(
        `Failed to load quiz session. (HTTP ${status})`
      );
    }
  );

  it('sends the correct GET request', async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValue(
      jsonResponse(quizSessionData)
    );

    await getQuizSession(10, controller.signal);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'http://localhost:8000/api/quiz-results/10/session',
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

    await expect(
      getQuizSession(10)
    ).rejects.toBe(error);
  });

  it('propagates abort errors', async () => {
    const error = new DOMException(
      'The operation was aborted.',
      'AbortError'
    );

    fetchMock.mockRejectedValue(error);

    await expect(
      getQuizSession(10)
    ).rejects.toBe(error);
  });
});

describe('getActiveQuiz without an active quiz', () => {
  it('returns a null quiz result ID', async () => {
    const data = {
      quiz_result_id: null,
    } satisfies QuizActiveResponse;

    fetchMock.mockResolvedValue(jsonResponse(data));

    await expect(getActiveQuiz(5)).resolves.toEqual(data);
  });
});
