import { test, expect, type Page } from '@playwright/test';

import {
  API_URL,
  authenticatedGet,
  authenticatedPost,
} from './helpers/auth';

import {
  prepareQuizUser,
  openQuiz,
  answerQuestion,
  answerAllQuestions,
  finishQuiz,
  correctAnswers,
} from './helpers/quiz';

import type { ProgressResponse } from '../src/types/progress';

async function getProgress(
  page: Page,
  timezone = 'UTC',
): Promise<ProgressResponse> {
  const response = await authenticatedGet(
    page,
    `/api/progress?timezone=${encodeURIComponent(timezone)}`,
  );

  expect(response.status()).toBe(200);

  return response.json();
}

async function openProgress(page: Page) {
  await page.goto('/progress');

  await expect(
    page.getByRole('heading', {
      name: 'Learning Progress',
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.getByRole('region', {
      name: 'Learning statistics',
    }),
  ).toBeVisible();
}

async function expectStat(
  page: Page,
  label: string,
  value: string,
) {
  const statistics = page.getByRole('region', {
    name: 'Learning statistics',
  });

  const card = statistics
    .getByText(label, { exact: true })
    .locator('../..');

  await expect(
    card.getByText(value, { exact: true }),
  ).toBeVisible();
}

async function selectTab(
  page: Page,
  name: 'Overview' | 'Learning' | 'Study streak',
) {
  const tab = page.getByRole('group', {
    name: 'Progress views',
  }).getByRole('button', {
    name,
    exact: true,
  });

  await tab.click();

  await expect(tab)
    .toHaveAttribute('aria-pressed', 'true');
}

async function completeQuiz(
  page: Page,
  results: boolean[] = [true, true, true, true, true],
) {
  await openQuiz(page);
  await answerAllQuestions(page, results);
  return finishQuiz(page);
}

function expectEmptyProgress(progress: ProgressResponse) {
  expect(progress).toMatchObject({
    total_xp: 0,
    completed_lessons: 0,
    average_score: 0,
    study_streak: 0,
  });

  expect(progress.course_progress).toHaveLength(1);

  expect(progress.course_progress[0]).toMatchObject({
    course_id: 1,
    title: 'Daily English',
    total_lessons: 6,
    completed_lessons: 0,
    progress_percentage: 0,
  });

  expect(progress.learning_activity).toHaveLength(7);

  for (const day of progress.learning_activity) {
    expect(day.completed_quizzes).toBe(0);
    expect(day.xp_earned).toBe(0);
  }
}

// Keep browser calendar and API date grouping in UTC
// until local calendar timezone handling is aligned.
test.use({ timezoneId: 'UTC' });

test.describe('Learning progress', () => {
  test.beforeEach(async ({ page }) => {
    await prepareQuizUser(page);
  });

  test('displays initial progress for a new user', async ({
    page,
  }) => {
    const progress = await getProgress(page);

    expectEmptyProgress(progress);

    await openProgress(page);

    await expectStat(page, 'Total XP', '0');
    await expectStat(page, 'Completed Lessons', '0');
    await expectStat(page, 'Average Score', '0%');

    await expectStat(
      page,
      'Current Level',
      String(progress.level),
    );
  });

  test('updates XP and statistics after quiz completion', async ({
    page,
  }) => {
    await completeQuiz(page);

    const progress = await getProgress(page);

    expect(progress).toMatchObject({
      total_xp: 50,
      completed_lessons: 1,
      average_score: 100,
    });

    await openProgress(page);

    await expectStat(page, 'Total XP', '50');
    await expectStat(page, 'Completed Lessons', '1');
    await expectStat(page, 'Average Score', '100%');
  });

  test('displays course completion percentage', async ({
    page,
  }) => {
    await completeQuiz(page);
    await openProgress(page);

    await expect(
      page.getByRole('heading', {
        name: 'Daily English',
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByText(
        '1 of 6 lessons completed',
        { exact: true },
      ),
    ).toBeVisible();

    await expect(
      page.getByRole('progressbar', {
        name: 'Daily English progress',
        exact: true,
      }),
    ).toHaveAttribute('aria-valuenow', '16.7');

    await expect(
      page.getByText('In progress', { exact: true }),
    ).toBeVisible();
  });

  test('counts repeated attempts as one completed lesson', async ({
    page,
  }) => {
    await completeQuiz(page);
    await completeQuiz(page);

    const progress = await getProgress(page);

    expect(progress).toMatchObject({
      total_xp: 50,
      completed_lessons: 1,
    });

    expect(progress.course_progress[0]).toMatchObject({
      completed_lessons: 1,
      progress_percentage: 16.7,
    });

    const completedQuizzes =
      progress.learning_activity.reduce(
        (sum, day) => sum + day.completed_quizzes,
        0,
      );

    expect(completedQuizzes).toBe(2);
  });

  test('calculates the average score across completed attempts', async ({
    page,
  }) => {
    await completeQuiz(page);

    await completeQuiz(page, [
      true, false, true, false, true,
    ]);

    const progress = await getProgress(page);

    // (100 + 60) / 2 = 80
    expect(progress.average_score).toBe(80);
    expect(progress.total_xp).toBe(50);
    expect(progress.completed_lessons).toBe(1);

    await openProgress(page);

    await expectStat(page, 'Average Score', '80%');
  });

  test('excludes unfinished quizzes from progress', async ({
    page,
  }) => {
    await openQuiz(page);

    await answerQuestion(
      page,
      correctAnswers[0],
      true,
    );

    const progress = await getProgress(page);

    expectEmptyProgress(progress);

    await openProgress(page);

    await expectStat(page, 'Total XP', '0');
    await expectStat(page, 'Completed Lessons', '0');
  });

  test('excludes review quizzes from normal learning statistics', async ({
    page,
  }) => {
    await completeQuiz(page, [
      false, true, true, true, true,
    ]);

    const before = await getProgress(page);

    expect(before).toMatchObject({
      total_xp: 40,
      average_score: 80,
      completed_lessons: 1,
    });

    const response = await authenticatedPost(
      page,
      '/api/reviews/lessons/1/start',
      { type: 'mistakes' },
    );

    expect(response.status()).toBe(201);

    const { quiz_result_id: quizId } =
      await response.json();

    await page.goto(`/lessons/1/quiz?reviewId=${quizId}`);

    await expect(
      page.getByRole('heading', {
        name: 'Question 1 / 1',
        exact: true,
      }),
    ).toBeVisible();

    await answerQuestion(page, 'こんにちは', true);

    await finishQuiz(page);

    const after = await getProgress(page);

    expect(after).toMatchObject({
      total_xp: before.total_xp,
      average_score: before.average_score,
      completed_lessons: before.completed_lessons,
      level: before.level,
    });

    expect(after.course_progress)
      .toEqual(before.course_progress);

    expect(
      after.learning_activity.reduce(
        (sum, day) => sum + day.completed_quizzes,
        0,
      ),
    ).toBe(1);

    expect(
      after.learning_activity.reduce(
        (sum, day) => sum + day.xp_earned,
        0,
      ),
    ).toBe(40);
  });

  test('displays learning activity and switches metrics', async ({
    page,
  }) => {
    await completeQuiz(page);
    await openProgress(page);
    await selectTab(page, 'Learning');

    const activity = page.getByRole('region', {
      name: 'Learning activity',
    });

    await expect(activity).toBeVisible();

    const total = activity.locator('[aria-live="polite"]');

    await expect(
      total.getByText(
        'Completed Quizzes (Last 7 Days)',
        { exact: true },
      ),
    ).toBeVisible();

    await expect(
      total.getByText('1', { exact: true }),
    ).toBeVisible();

    const xpButton = activity.getByRole('button', {
      name: 'XP Earned',
      exact: true,
    });

    await xpButton.click();

    await expect(xpButton)
      .toHaveAttribute('aria-pressed', 'true');

    await expect(
      total.getByText(
        'XP Earned (Last 7 Days)',
        { exact: true },
      ),
    ).toBeVisible();

    await expect(
      total.getByText('50 XP', { exact: true }),
    ).toBeVisible();

    await selectTab(page, 'Overview');

    await expect(
      page.getByRole('region', {
        name: 'Course progress',
      }),
    ).toBeVisible();
  });

  test('displays the current study streak', async ({
    page,
  }) => {
    await completeQuiz(page);

    const progress = await getProgress(page);

    expect(progress.study_streak).toBe(1);

    await openProgress(page);
    await selectTab(page, 'Study streak');

    const streak = page.getByRole('region', {
      name: 'Study streak',
    });

    await expect(
      streak.getByText('1 day', { exact: true }),
    ).toBeVisible();

    await expect(
      streak.getByRole('progressbar', {
        name: '30-day streak challenge',
      }),
    ).toHaveAttribute('aria-valuenow', '1');

    await expect(
      streak.getByText('1 / 30 days', {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      streak.getByText('29 more days to reach your goal.', {
        exact: true,
      }),
    ).toBeVisible();
  });

  test('sends the browser timezone and validates invalid timezones', async ({
    page,
  }) => {
    const responsePromise = page.waitForResponse(
      (response) => {
        const url = new URL(response.url());

        return (
          url.origin === API_URL &&
          url.pathname === '/api/progress' &&
          response.request().method() === 'GET'
        );
      },
    );

    await openProgress(page);

    const response = await responsePromise;

    expect(response.status()).toBe(200);

    const url = new URL(response.url());

    expect(url.searchParams.get('timezone')).toBe('UTC');

    const tokyoProgress = await getProgress(
      page,
      'Asia/Tokyo',
    );

    expect(tokyoProgress.learning_activity)
      .toHaveLength(7);

    const invalidResponse = await authenticatedGet(
      page,
      '/api/progress?timezone=Invalid%2FTimezone',
    );

    expect(invalidResponse.status()).toBe(422);
  });

  test('isolates progress between different users', async ({
    page,
    browser,
  }) => {
    await completeQuiz(page);

    const otherContext = await browser.newContext({
      baseURL: 'http://127.0.0.1:3001',
      timezoneId: 'UTC',
    });

    try {
      const otherPage = await otherContext.newPage();

      await prepareQuizUser(otherPage);

      expectEmptyProgress(
        await getProgress(otherPage),
      );

      await openProgress(otherPage);

      await expectStat(otherPage, 'Total XP', '0');

      const original = await getProgress(page);

      expect(original).toMatchObject({
        total_xp: 50,
        completed_lessons: 1,
        average_score: 100,
      });
    } finally {
      await otherContext.close();
    }
  });
});

test('requires login to view learning progress', async ({
  page,
}) => {
  await page.goto('/progress');

  await expect(
    page.getByRole('alert').filter({
      hasText: /^Please log in to view your progress\.$/,
    }),
  ).toHaveText('Please log in to view your progress.');

  await expect(
    page.getByRole('region', {
      name: 'Learning statistics',
    }),
  ).toHaveCount(0);
});
