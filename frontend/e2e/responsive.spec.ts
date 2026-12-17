import { test, expect, type Page } from '@playwright/test';

import {
  prepareQuizUser,
  openQuiz,
  answerQuestion,
  answerAllQuestions,
  finishQuiz,
} from './helpers/quiz';

const viewports = [
  {
    name: 'Mobile',
    width: 390,
    height: 844,
  },
  {
    name: 'Tablet',
    width: 768,
    height: 1024,
  },
  {
    name: 'Desktop',
    width: 1440,
    height: 900,
  },
];

async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(async () => {
    return page.evaluate(() => {
      return (
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth
      );
    });
  }).toBeLessThanOrEqual(1);
}

for (const viewport of viewports) {
  test.describe(`Responsive layout - ${viewport.name}`, () => {
    test.use({
      viewport: {
        width: viewport.width,
        height: viewport.height,
      },
    });

    test('displays the home page without horizontal overflow', async ({
      page,
    }) => {
      await page.goto('/');

      await expect(page.locator('body')).toBeVisible();

      await expectNoHorizontalOverflow(page);
    });

    test('displays courses and opens course details', async ({
      page,
    }) => {
      await page.goto('/courses');

      const card = page.getByRole('article').filter({
        has: page.getByRole('heading', {
          name: 'Daily English',
          exact: true,
        }),
      });

      await expect(card).toBeVisible();

      await expectNoHorizontalOverflow(page);

      await card.click();

      await expect(page).toHaveURL(/\/courses\/1$/);

      await expect(
        page.getByRole('button', {
          name: 'Unit 1 — Greetings',
          exact: true,
        }),
      ).toBeVisible();

      await expectNoHorizontalOverflow(page);
    });

    test('displays a usable login form', async ({ page }) => {
      await page.goto('/login');

      await expect(
        page.getByRole('heading', {
          name: 'Welcome back!',
          exact: true,
        }),
      ).toBeVisible();

      const email = page.getByLabel('Email Address', {
        exact: true,
      });

      const password = page.getByLabel('Password', {
        exact: true,
      });

      await email.fill('responsive@example.com');
      await password.fill('ExamplePassword123!');

      await expect(email)
        .toHaveValue('responsive@example.com');

      await expect(password)
        .toHaveValue('ExamplePassword123!');

      await expect(
        page.getByRole('button', {
          name: 'Log in',
          exact: true,
        }),
      ).toBeVisible();

      await expectNoHorizontalOverflow(page);
    });

    test('allows users to answer quiz questions', async ({
      page,
    }) => {
      // Guest quizzes do not require authentication.
      await openQuiz(page);

      await expectNoHorizontalOverflow(page);

      await answerQuestion(page, 'こんにちは', true);

      await expect(
        page.getByRole('progressbar', {
          name: 'Quiz progress',
        }),
      ).toHaveAttribute('aria-valuenow', '20');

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

      await expectNoHorizontalOverflow(page);
    });

    test('displays the progress dashboard and its tabs', async ({
      page,
    }) => {
      await prepareQuizUser(page);
      await openQuiz(page);

      await answerAllQuestions(page, [
        true, true, true, true, true,
      ]);

      await finishQuiz(page);

      await expectNoHorizontalOverflow(page);

      await page.goto('/progress');

      await expect(
        page.getByRole('region', {
          name: 'Learning statistics',
        }),
      ).toBeVisible();

      await expectNoHorizontalOverflow(page);

      const tabs = page.getByRole('group', {
        name: 'Progress views',
      });

      await tabs.getByRole('button', {
        name: 'Learning',
        exact: true,
      }).click();

      await expect(
        page.getByRole('region', {
          name: 'Learning activity',
        }),
      ).toBeVisible();

      await expectNoHorizontalOverflow(page);

      await tabs.getByRole('button', {
        name: 'Study streak',
        exact: true,
      }).click();

      await expect(
        page.getByRole('region', {
          name: 'Study streak',
        }),
      ).toBeVisible();

      await expectNoHorizontalOverflow(page);
    });
  });
}
