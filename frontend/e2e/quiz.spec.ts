import { test, expect, type Page } from '@playwright/test';

import {
  createTestUser,
  registerUser,
  loginUser,
  authenticatedGet,
} from './helpers/auth';

const LESSON_ID = 1;

async function openQuiz(page: Page) {
  await page.goto(`/lessons/${LESSON_ID}/quiz`);

  await expect(
    page.getByRole('heading', {
      name: 'Question 1 / 5',
      exact: true,
    }),
  ).toBeVisible();
}

test.describe('Quiz browser interactions', () => {
  test.beforeEach(async ({ page }) => {
    const user = createTestUser();

    await registerUser(page, user);
    await loginUser(page, user);
    await openQuiz(page);
  });

  test('displays the first question and four answer options', async ({
    page,
  }) => {
    await expect(
      page.getByText('Choose the correct answer', {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.locator('button[aria-pressed]:not([aria-label])'),
    ).toHaveCount(4);

    await expect(
      page.getByRole('progressbar', {
        name: 'Quiz progress',
      }),
    ).toHaveAttribute('aria-valuenow', '0');
  });

  test('disables answer submission until an option is selected', async ({
    page,
  }) => {
    const checkButton = page.getByRole('button', {
      name: 'Check Answer →',
      exact: true,
    });

    await expect(checkButton).toBeDisabled();

    await page.locator('button[aria-pressed]:not([aria-label])').first().click();

    await expect(checkButton).toBeEnabled();
  });

  test('allows only one selected answer at a time', async ({
    page,
  }) => {
    const options = page.locator('button[aria-pressed]:not([aria-label])');

    await options.nth(0).click();

    await expect(options.nth(0))
      .toHaveAttribute('aria-pressed', 'true');

    await options.nth(1).click();

    await expect(options.nth(0))
      .toHaveAttribute('aria-pressed', 'false');

    await expect(options.nth(1))
      .toHaveAttribute('aria-pressed', 'true');

    await expect(
      page.locator('button[aria-pressed="true"]:not([aria-label])'),
    ).toHaveCount(1);
  });

  test('saves an answer and advances to the next question', async ({
    page,
  }) => {
    await page.locator('button[aria-pressed]:not([aria-label])').first().click();

    await page.getByRole('button', {
      name: 'Check Answer →',
      exact: true,
    }).click();

    const nextButton = page.getByRole('button', {
      name: 'Next Question →',
      exact: true,
    });

    await expect(nextButton).toBeVisible();

    await expect(
      page.getByRole('progressbar', {
        name: 'Quiz progress',
      }),
    ).toHaveAttribute('aria-valuenow', '20');

    await expect(
      page.getByRole('button', {
        name: 'Check Answer →',
        exact: true,
      }),
    ).toBeDisabled();

    await nextButton.click();

    await expect(
      page.getByRole('heading', {
        name: 'Question 2 / 5',
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByRole('button', {
        name: 'Check Answer →',
        exact: true,
      }),
    ).toBeDisabled();
  });

  test('restores saved progress after reloading the page', async ({
    page,
  }) => {
    const activeBefore = await authenticatedGet(
      page,
      `/api/lessons/${LESSON_ID}/quiz/active`,
    );

    expect(activeBefore.status()).toBe(200);

    const { quiz_result_id: quizId } =
      await activeBefore.json();

    expect(quizId).toEqual(expect.any(Number));

    await page.locator('button[aria-pressed]:not([aria-label])').first().click();

    await page.getByRole('button', {
      name: 'Check Answer →',
      exact: true,
    }).click();

    await expect(
      page.getByRole('button', {
        name: 'Next Question →',
        exact: true,
      }),
    ).toBeVisible();

    await page.reload();

    await expect(
      page.getByRole('heading', {
        name: 'Question 2 / 5',
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByRole('progressbar', {
        name: 'Quiz progress',
      }),
    ).toHaveAttribute('aria-valuenow', '20');

    const activeAfter = await authenticatedGet(
      page,
      `/api/lessons/${LESSON_ID}/quiz/active`,
    );

    expect(activeAfter.status()).toBe(200);

    expect(await activeAfter.json()).toMatchObject({
      quiz_result_id: quizId,
    });

    const session = await authenticatedGet(
      page,
      `/api/quiz-results/${quizId}/session`,
    );

    expect(session.status()).toBe(200);

    const body = await session.json();

    expect(body).toMatchObject({
      quiz_result_id: quizId,
      status: 'in_progress',
      total_questions: 5,
      answered_count: 1,
    });

    expect(body.user_answers).toHaveLength(1);
    expect(body.correct_count + body.wrong_count).toBe(1);
  });
});
