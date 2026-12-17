import { test, expect, type Page } from '@playwright/test';

import {
  API_URL,
  createTestUser,
  registerUser,
  loginUser,
  logoutUser,
  authenticatedGet,
} from './helpers/auth';

import {
  openQuiz,
  answerQuestion,
  correctAnswers,
  prepareQuizUser,
} from './helpers/quiz';

const QUESTION_ID = 1;

function bookmarkButton(page: Page) {
  return page.getByRole('button', {
    name: /bookmark/i,
  });
}

async function getBookmarkIds(page: Page): Promise<number[]> {
  const response = await authenticatedGet(
    page,
    '/api/bookmarks/questions',
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  return body.bookmarks.map(
    (bookmark: { question_id: number }) =>
      bookmark.question_id,
  );
}

async function addBookmark(page: Page) {
  const button = bookmarkButton(page);

  await expect(button).toBeEnabled();

  await expect(button)
    .toHaveAttribute('aria-pressed', 'false');

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url() ===
          `${API_URL}/api/questions/${QUESTION_ID}/bookmark` &&
        response.request().method() === 'POST',
    ),
    button.click(),
  ]);

  expect(response.ok()).toBeTruthy();

  await expect(button)
    .toHaveAttribute('aria-pressed', 'true');
}

test.describe('Question bookmarks', () => {
  test.beforeEach(async ({ page }) => {
    await prepareQuizUser(page);
    await openQuiz(page);
  });

  test('displays an unbookmarked question initially', async ({
    page,
  }) => {
    await expect(bookmarkButton(page)).toBeVisible();

    await expect(bookmarkButton(page))
      .toHaveAttribute('aria-pressed', 'false');

    expect(await getBookmarkIds(page)).toEqual([]);
  });

  test('adds a question to bookmarks', async ({ page }) => {
    await addBookmark(page);

    expect(await getBookmarkIds(page)).toEqual([
      QUESTION_ID,
    ]);
  });

  test('removes a bookmarked question', async ({ page }) => {
    await addBookmark(page);

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url() ===
            `${API_URL}/api/questions/${QUESTION_ID}/bookmark` &&
          response.request().method() === 'DELETE',
      ),
      bookmarkButton(page).click(),
    ]);

    expect(response.ok()).toBeTruthy();

    await expect(bookmarkButton(page))
      .toHaveAttribute('aria-pressed', 'false');

    expect(await getBookmarkIds(page)).toEqual([]);
  });

  test('preserves bookmarks after page reload', async ({
    page,
  }) => {
    await addBookmark(page);

    await page.reload();

    await expect(bookmarkButton(page))
      .toHaveAttribute('aria-pressed', 'true');

    expect(await getBookmarkIds(page)).toEqual([
      QUESTION_ID,
    ]);
  });

  test('keeps bookmark state separate for each question', async ({
    page,
  }) => {
    await addBookmark(page);

    await answerQuestion(page, correctAnswers[0], true);

    await page.getByRole('button', {
      name: 'Next Question →',
      exact: true,
    }).click();

    await expect(
      page.getByRole('heading', {
        name: 'Question 2 / 5',
        exact: true,
      }),
    ).toBeVisible();

    await expect(bookmarkButton(page))
      .toHaveAttribute('aria-pressed', 'false');

    expect(await getBookmarkIds(page)).toEqual([
      QUESTION_ID,
    ]);
  });

  test('isolates bookmarks between users', async ({
    page,
    browser,
  }) => {
    await addBookmark(page);

    const otherContext = await browser.newContext({
      baseURL: 'http://127.0.0.1:3001',
    });

    try {
      const otherPage = await otherContext.newPage();

      await prepareQuizUser(otherPage);
      await openQuiz(otherPage);

      await expect(bookmarkButton(otherPage))
        .toHaveAttribute('aria-pressed', 'false');

      expect(await getBookmarkIds(otherPage)).toEqual([]);

      expect(await getBookmarkIds(page)).toEqual([
        QUESTION_ID,
      ]);
    } finally {
      await otherContext.close();
    }
  });
});

test('preserves bookmarks after logout and login', async ({
  page,
}) => {
  const user = createTestUser();

  await registerUser(page, user);
  await loginUser(page, user);
  await openQuiz(page);

  await addBookmark(page);

  await logoutUser(page);

  await loginUser(page, user);
  await openQuiz(page);

  await expect(bookmarkButton(page))
    .toHaveAttribute('aria-pressed', 'true');

  expect(await getBookmarkIds(page)).toEqual([
    QUESTION_ID,
  ]);
});

test('does not display bookmark controls for guests', async ({
  page,
}) => {
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url() === `${API_URL}/api/bookmarks/questions` &&
      response.request().method() === 'GET',
  );

  await openQuiz(page);

  const response = await responsePromise;

  expect(response.status()).toBe(401);

  await expect(bookmarkButton(page)).toHaveCount(0);
});

test('rejects unauthenticated bookmark creation', async ({
  request,
}) => {
  const response = await request.post(
    `${API_URL}/api/questions/${QUESTION_ID}/bookmark`,
    {
      headers: {
        Accept: 'application/json',
      },
    },
  );

  expect(response.status()).toBe(401);
});

test('rejects unauthenticated bookmark listing', async ({
  request,
}) => {
  const response = await request.get(
    `${API_URL}/api/bookmarks/questions`,
    {
      headers: {
        Accept: 'application/json',
      },
    },
  );

  expect(response.status()).toBe(401);
});
