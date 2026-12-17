import { test, expect, type Page } from '@playwright/test';

import {
  API_URL,
  createTestUser,
  registerUser,
  loginUser,
  authenticatedGet,
  authenticatedPost,
} from './helpers/auth';

const LESSON_ID = 1;

async function prepareUser(page: Page) {
  const user = createTestUser();

  await registerUser(page, user);
  await loginUser(page, user);

  return user;
}

async function startQuiz(page: Page): Promise<number> {
  const response = await authenticatedPost(
    page,
    `/api/lessons/${LESSON_ID}/quiz/start`,
  );

  expect(response.status()).toBe(201);

  const body = await response.json();

  expect(body.quiz_result_id).toEqual(expect.any(Number));

  return body.quiz_result_id;
}

test.describe('Quiz API integration', () => {
  test('starts a new normal quiz', async ({ page }) => {
    await prepareUser(page);

    const quizId = await startQuiz(page);

    const response = await authenticatedGet(
      page,
      `/api/quiz-results/${quizId}/session`,
    );

    expect(response.status()).toBe(200);

    expect(await response.json()).toMatchObject({
      quiz_result_id: quizId,
      lesson_id: LESSON_ID,
      quiz_type: 'normal',
      status: 'in_progress',
      total_questions: 5,
      answered_count: 0,
      correct_count: 0,
      wrong_count: 0,
      user_answers: [],
    });
  });

  test('reuses an existing in-progress quiz', async ({ page }) => {
    await prepareUser(page);

    const quizId = await startQuiz(page);

    const response = await authenticatedPost(
      page,
      `/api/lessons/${LESSON_ID}/quiz/start`,
    );

    expect(response.status()).toBe(200);

    expect(await response.json()).toMatchObject({
      quiz_result_id: quizId,
    });
  });

  test('finds an active quiz for the current user', async ({ page }) => {
    await prepareUser(page);

    const before = await authenticatedGet(
      page,
      `/api/lessons/${LESSON_ID}/quiz/active`,
    );

    expect(before.status()).toBe(200);

    expect(await before.json()).toMatchObject({
      quiz_result_id: null,
    });

    const quizId = await startQuiz(page);

    const after = await authenticatedGet(
      page,
      `/api/lessons/${LESSON_ID}/quiz/active`,
    );

    expect(after.status()).toBe(200);

    expect(await after.json()).toMatchObject({
      quiz_result_id: quizId,
    });
  });

  test('rejects finishing an unanswered quiz', async ({ page }) => {
    await prepareUser(page);

    const quizId = await startQuiz(page);

    const response = await authenticatedPost(
      page,
      `/api/quiz-results/${quizId}/finish`,
    );

    expect(response.status()).toBe(422);

    const session = await authenticatedGet(
      page,
      `/api/quiz-results/${quizId}/session`,
    );

    expect(session.status()).toBe(200);

    expect(await session.json()).toMatchObject({
      status: 'in_progress',
      answered_count: 0,
    });
  });

  test('rejects result access before quiz completion', async ({ page }) => {
    await prepareUser(page);

    const quizId = await startQuiz(page);

    const response = await authenticatedGet(
      page,
      `/api/quiz-results/${quizId}`,
    );

    expect(response.status()).toBe(422);
  });

  test('prevents access to another users quiz', async ({
    page,
    browser,
  }) => {
    await prepareUser(page);

    const quizId = await startQuiz(page);

    const otherContext = await browser.newContext({
      baseURL: 'http://127.0.0.1:3001',
    });

    try {
      const otherPage = await otherContext.newPage();

      await prepareUser(otherPage);

      const session = await authenticatedGet(
        otherPage,
        `/api/quiz-results/${quizId}/session`,
      );

      expect(session.status()).toBe(403);

      const result = await authenticatedGet(
        otherPage,
        `/api/quiz-results/${quizId}`,
      );

      expect(result.status()).toBe(403);

      const finish = await authenticatedPost(
        otherPage,
        `/api/quiz-results/${quizId}/finish`,
      );

      expect(finish.status()).toBe(403);
    } finally {
      await otherContext.close();
    }
  });

  test('rejects unauthenticated access to active quizzes', async ({
    request,
  }) => {
    const response = await request.get(
      `${API_URL}/api/lessons/${LESSON_ID}/quiz/active`,
      {
        headers: {
          Accept: 'application/json',
        },
      },
    );

    expect(response.status()).toBe(401);
  });
});
