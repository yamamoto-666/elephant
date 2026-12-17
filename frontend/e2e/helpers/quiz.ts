import { expect, type Page } from '@playwright/test';

import {
  createTestUser,
  registerUser,
  loginUser,
  authenticatedGet,
} from './auth';

export const LESSON_ID = 1;

export const correctAnswers = [
  'こんにちは',
  'さようなら',
  'おはようございます',
  'こんばんは',
  'おやすみなさい',
];

export const wrongAnswers = [
  'さようなら',
  'おはようございます',
  'こんばんは',
  'ありがとう',
  'こんにちは',
];

export async function prepareQuizUser(page: Page) {
  const user = createTestUser();

  await registerUser(page, user);
  await loginUser(page, user);

  return user;
}

export async function openQuiz(
  page: Page,
  lessonId = LESSON_ID,
) {
  await page.goto(`/lessons/${lessonId}/quiz`);

  await expect(
    page.getByRole('heading', {
      name: 'Question 1 / 5',
      exact: true,
    }),
  ).toBeVisible();
}

export async function answerQuestion(
  page: Page,
  answer: string,
  isCorrect: boolean,
) {
  const option = page
    .locator('button[aria-pressed]:not([aria-label])')
    .filter({
      has: page.getByText(answer, { exact: true }),
    });

  await expect(option).toHaveCount(1);

  await option.click();

  await expect(option)
    .toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', {
    name: 'Check Answer →',
    exact: true,
  }).click();

  await expect(
    page.getByText(
      isCorrect
        ? 'Correct! Great job!'
        : 'Incorrect. Keep practicing!',
      { exact: true },
    ),
  ).toBeVisible();
}

export async function answerAllQuestions(
  page: Page,
  results: boolean[],
) {
  expect(results).toHaveLength(5);

  for (let index = 0; index < results.length; index++) {
    await expect(
      page.getByRole('heading', {
        name: `Question ${index + 1} / 5`,
        exact: true,
      }),
    ).toBeVisible();

    await answerQuestion(
      page,
      results[index]
        ? correctAnswers[index]
        : wrongAnswers[index],
      results[index],
    );

    await expect(
      page.getByRole('progressbar', {
        name: 'Quiz progress',
      }),
    ).toHaveAttribute(
      'aria-valuenow',
      String((index + 1) * 20),
    );

    if (index < results.length - 1) {
      await page.getByRole('button', {
        name: 'Next Question →',
        exact: true,
      }).click();
    }
  }

  await expect(
    page.getByRole('button', {
      name: 'Finish Quiz →',
      exact: true,
    }),
  ).toBeVisible();
}

export async function finishQuiz(page: Page): Promise<number> {
  await page.getByRole('button', {
    name: 'Finish Quiz →',
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/quiz-results\/\d+$/);

  await expect(
    page.getByRole('heading', {
      name: 'Great job!',
      exact: true,
    }),
  ).toBeVisible();

  const quizId = Number(
    new URL(page.url()).pathname.split('/').pop(),
  );

  expect(Number.isSafeInteger(quizId)).toBe(true);
  expect(quizId).toBeGreaterThan(0);

  return quizId;
}

export async function getQuizResult(
  page: Page,
  quizId: number,
) {
  const response = await authenticatedGet(
    page,
    `/api/quiz-results/${quizId}`,
  );

  expect(response.status()).toBe(200);

  return response.json();
}

export async function expectResultCard(
  page: Page,
  heading: string,
  value: string,
) {
  const card = page.getByRole('heading', {
    name: heading,
    exact: true,
  }).locator('..');

  await expect(
    card.getByText(value, { exact: true }),
  ).toBeVisible();
}
