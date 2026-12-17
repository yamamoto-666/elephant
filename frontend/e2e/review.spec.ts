import { test, expect, type Page } from '@playwright/test';

import {
  authenticatedGet,
  authenticatedPost,
} from './helpers/auth';

import {
  prepareQuizUser,
  openQuiz,
  answerQuestion,
  answerAllQuestions,
  finishQuiz,
  getQuizResult,
  expectResultCard,
} from './helpers/quiz';

async function getReviews(page: Page) {
  const response = await authenticatedGet(
    page,
    '/api/reviews/lessons',
  );

  expect(response.status()).toBe(200);

  return response.json();
}

async function openReviewPage(page: Page) {
  await page.goto('/review');

  await expect(
    page.getByRole('heading', {
      name: 'Review',
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.getByRole('button', {
      name: 'All',
      exact: true,
    }),
  ).toBeVisible();
}

async function addBookmark(
  page: Page,
  questionId: number,
) {
  const response = await authenticatedPost(
    page,
    `/api/questions/${questionId}/bookmark`,
  );

  expect(response.ok()).toBeTruthy();
}

async function prepareMistakes(page: Page) {
  await openQuiz(page);

  await answerAllQuestions(page, [
    false, false, true, true, true,
  ]);

  await finishQuiz(page);

  // Questions 1 and 2 are incorrect.
  // Questions 3, 4 and 5 are correct.
}

async function prepareMixedReview(page: Page) {
  await prepareMistakes(page);

  await addBookmark(page, 1);
  await addBookmark(page, 3);

  // Mistakes: 1, 2
  // Bookmarks: 1, 3
  // All: 1, 2, 3
}

async function selectTab(
  page: Page,
  name: 'All' | 'Mistakes' | 'Bookmarks',
) {
  const tab = page.getByRole('button', {
    name,
    exact: true,
  });

  await tab.click();

  await expect(tab)
    .toHaveAttribute('aria-pressed', 'true');
}

async function startReview(
  page: Page,
  count: number,
): Promise<number> {
  await page.getByRole('button', {
    name: 'Start Review',
    exact: true,
  }).click();

  await expect(page).toHaveURL(
    /\/lessons\/1\/quiz\?reviewId=\d+$/,
  );

  await expect(
    page.getByRole('heading', {
      name: `Question 1 / ${count}`,
      exact: true,
    }),
  ).toBeVisible();

  const quizId = Number(
    new URL(page.url()).searchParams.get('reviewId'),
  );

  expect(Number.isSafeInteger(quizId)).toBe(true);
  expect(quizId).toBeGreaterThan(0);

  return quizId;
}

async function getReviewQuestionIds(
  page: Page,
  quizId: number,
): Promise<number[]> {
  const response = await authenticatedGet(
    page,
    `/api/quiz-results/${quizId}/questions`,
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  return body.data.map(
    (question: { id: number }) => question.id,
  );
}

test.describe('Review quizzes', () => {
  test.beforeEach(async ({ page }) => {
    await prepareQuizUser(page);
  });

  test('displays an empty review dashboard for a new user', async ({
    page,
  }) => {
    await openReviewPage(page);

    await expect(
      page.getByRole('heading', {
        name: 'No questions to review',
        exact: true,
      }),
    ).toBeVisible();

    const reviews = await getReviews(page);

    expect(reviews.summary).toEqual({
      total_questions: 0,
      mistakes_count: 0,
      bookmarks_count: 0,
    });

    expect(reviews.lessons).toEqual([]);

    await expect(
      page.getByRole('button', {
        name: 'Start Review',
        exact: true,
      }),
    ).toHaveCount(0);
  });

  test('includes incorrect answers but excludes correct answers', async ({
    page,
  }) => {
    await prepareMistakes(page);
    await openReviewPage(page);

    await expect(
      page.getByRole('heading', {
        name: 'Basic Greetings',
        exact: true,
      }),
    ).toBeVisible();

    const reviews = await getReviews(page);

    expect(reviews.summary).toMatchObject({
      total_questions: 2,
      mistakes_count: 2,
      bookmarks_count: 0,
    });

    expect(reviews.lessons).toHaveLength(1);

    expect(reviews.lessons[0]).toMatchObject({
      lesson_id: 1,
      mistakes_count: 2,
      total_questions: 2,
    });

    expect(
      [...reviews.lessons[0].mistake_question_ids].sort(),
    ).toEqual([1, 2]);

    expect(
      [...reviews.lessons[0].question_ids].sort(),
    ).toEqual([1, 2]);
  });

  test('includes bookmarked questions without quiz attempts', async ({
    page,
  }) => {
    await addBookmark(page, 3);
    await openReviewPage(page);

    const reviews = await getReviews(page);

    expect(reviews.summary).toMatchObject({
      total_questions: 1,
      mistakes_count: 0,
      bookmarks_count: 1,
    });

    expect(reviews.lessons[0].bookmark_question_ids)
      .toEqual([3]);

    await expect(
      page.getByText('1 questions', { exact: true }),
    ).toBeVisible();
  });

  test('deduplicates mistaken and bookmarked questions', async ({
    page,
  }) => {
    await prepareMixedReview(page);

    const reviews = await getReviews(page);

    expect(reviews.summary).toMatchObject({
      total_questions: 3,
      mistakes_count: 2,
      bookmarks_count: 2,
    });

    expect(
      [...reviews.lessons[0].question_ids].sort(),
    ).toEqual([1, 2, 3]);
  });

  test('switches between review type filters', async ({
    page,
  }) => {
    await prepareMixedReview(page);
    await openReviewPage(page);

    await expect(
      page.getByText('3 questions', { exact: true }),
    ).toBeVisible();

    await selectTab(page, 'Mistakes');

    await expect(
      page.getByText('2 questions', { exact: true }),
    ).toBeVisible();

    await selectTab(page, 'Bookmarks');

    await expect(
      page.getByText('2 questions', { exact: true }),
    ).toBeVisible();

    await selectTab(page, 'All');

    await expect(
      page.getByText('3 questions', { exact: true }),
    ).toBeVisible();
  });

  test('starts a review containing only mistakes', async ({
    page,
  }) => {
    await prepareMixedReview(page);
    await openReviewPage(page);

    await selectTab(page, 'Mistakes');

    const quizId = await startReview(page, 2);

    expect(
      await getReviewQuestionIds(page, quizId),
    ).toEqual([1, 2]);
  });

  test('starts a review containing only bookmarks', async ({
    page,
  }) => {
    await prepareMixedReview(page);
    await openReviewPage(page);

    await selectTab(page, 'Bookmarks');

    const quizId = await startReview(page, 2);

    expect(
      await getReviewQuestionIds(page, quizId),
    ).toEqual([1, 3]);
  });

  test('restores review progress after reloading', async ({
    page,
  }) => {
    await prepareMixedReview(page);
    await openReviewPage(page);

    const quizId = await startReview(page, 3);

    expect(
      await getReviewQuestionIds(page, quizId),
    ).toEqual([1, 2, 3]);

    await answerQuestion(page, 'こんにちは', true);

    await page.reload();

    await expect(
      page.getByRole('heading', {
        name: 'Question 2 / 3',
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByRole('progressbar', {
        name: 'Quiz progress',
      }),
    ).toHaveAttribute('aria-valuenow', '33');

    const response = await authenticatedGet(
      page,
      `/api/quiz-results/${quizId}/session`,
    );

    expect(response.status()).toBe(200);

    expect(await response.json()).toMatchObject({
      quiz_result_id: quizId,
      quiz_type: 'review',
      status: 'in_progress',
      total_questions: 3,
      answered_count: 1,
      correct_count: 1,
      wrong_count: 0,
    });
  });

  test('completes a review without awarding additional XP', async ({
    page,
  }) => {
    await prepareMixedReview(page);

    const before = await authenticatedGet(
      page,
      '/api/progress',
    );

    expect(before.status()).toBe(200);
    expect((await before.json()).total_xp).toBe(30);

    await openReviewPage(page);

    const quizId = await startReview(page, 3);

    const answers = [
      'こんにちは',
      'さようなら',
      'おはようございます',
    ];

    for (let index = 0; index < answers.length; index++) {
      await expect(
        page.getByRole('heading', {
          name: `Question ${index + 1} / 3`,
          exact: true,
        }),
      ).toBeVisible();

      await answerQuestion(page, answers[index], true);

      if (index < answers.length - 1) {
        await page.getByRole('button', {
          name: 'Next Question →',
          exact: true,
        }).click();
      }
    }

    const completedId = await finishQuiz(page);

    expect(completedId).toBe(quizId);

    await expect(
      page.getByText('You completed the review.', {
        exact: true,
      }),
    ).toBeVisible();

    await expectResultCard(page, 'Correct Answers', '3/3');
    await expectResultCard(page, 'Accuracy', '100%');
    await expectResultCard(page, 'XP Earned', '+0 XP');

    const result = await getQuizResult(page, quizId);

    expect(result.quiz_result).toMatchObject({
      quiz_type: 'review',
      status: 'completed',
      total_questions: 3,
      correct_count: 3,
      wrong_count: 0,
      score: 100,
      xp_earned: 0,
    });

    expect(result.navigation.next_lesson_id).toBeNull();

    const after = await authenticatedGet(
      page,
      '/api/progress',
    );

    expect(after.status()).toBe(200);
    expect((await after.json()).total_xp).toBe(30);

    await expect(
      page.getByRole('link', {
        name: 'Next Lesson →',
        exact: true,
      }),
    ).toHaveCount(0);

    await page.getByRole('link', {
      name: '← Back to Review',
      exact: true,
    }).click();

    await expect(page).toHaveURL(/\/review$/);
  });

  test('rejects review creation when no questions are available', async ({
    page,
  }) => {
    const response = await authenticatedPost(
      page,
      '/api/reviews/lessons/1/start',
      { type: 'all' },
    );

    expect(response.status()).toBe(422);
  });
});

test.describe('Review lifecycle and isolation', () => {
  test.beforeEach(async ({ page }) => {
    await prepareQuizUser(page);
  });

  test('removes mistakes after a successful completed review', async ({
    page,
  }) => {
    await prepareMistakes(page);
    await openReviewPage(page);

    await selectTab(page, 'Mistakes');
    await startReview(page, 2);

    await answerQuestion(page, 'こんにちは', true);

    await page.getByRole('button', {
      name: 'Next Question →',
      exact: true,
    }).click();

    await answerQuestion(page, 'さようなら', true);

    await finishQuiz(page);

    const reviews = await getReviews(page);

    expect(reviews.summary).toEqual({
      total_questions: 0,
      mistakes_count: 0,
      bookmarks_count: 0,
    });

    expect(reviews.lessons).toEqual([]);

    await openReviewPage(page);

    await expect(
      page.getByRole('heading', {
        name: 'No questions to review',
        exact: true,
      }),
    ).toBeVisible();
  });

  test('keeps mistakes until the review is completed', async ({
    page,
  }) => {
    await prepareMistakes(page);
    await openReviewPage(page);

    const quizId = await startReview(page, 2);

    await answerQuestion(page, 'こんにちは', true);

    const response = await authenticatedGet(
      page,
      `/api/quiz-results/${quizId}/session`,
    );

    expect(response.status()).toBe(200);

    expect(await response.json()).toMatchObject({
      status: 'in_progress',
      answered_count: 1,
      correct_count: 1,
    });

    const reviews = await getReviews(page);

    expect(reviews.summary.mistakes_count).toBe(2);

    expect(
      [...reviews.lessons[0].mistake_question_ids].sort(),
    ).toEqual([1, 2]);
  });

  test('preserves bookmarked questions after correct review answers', async ({
    page,
  }) => {
    await prepareMixedReview(page);
    await openReviewPage(page);

    await startReview(page, 3);

    const answers = [
      'こんにちは',
      'さようなら',
      'おはようございます',
    ];

    for (let index = 0; index < answers.length; index++) {
      await answerQuestion(page, answers[index], true);

      if (index < answers.length - 1) {
        await page.getByRole('button', {
          name: 'Next Question →',
          exact: true,
        }).click();
      }
    }

    await finishQuiz(page);

    const reviews = await getReviews(page);

    expect(reviews.summary).toEqual({
      total_questions: 2,
      mistakes_count: 0,
      bookmarks_count: 2,
    });

    expect(reviews.lessons[0].mistake_question_ids)
      .toEqual([]);

    expect(
      [...reviews.lessons[0].bookmark_question_ids].sort(),
    ).toEqual([1, 3]);

    await openReviewPage(page);

    await selectTab(page, 'Mistakes');

    await expect(
      page.getByRole('heading', {
        name: 'No questions to review',
        exact: true,
      }),
    ).toBeVisible();

    await selectTab(page, 'Bookmarks');

    await expect(
      page.getByText('2 questions', { exact: true }),
    ).toBeVisible();
  });

  test('adds a question back to mistakes after a later incorrect answer', async ({
    page,
  }) => {
    await prepareMistakes(page);

    await openQuiz(page);

    await answerAllQuestions(page, [
      true, true, true, true, true,
    ]);

    await finishQuiz(page);

    const cleared = await getReviews(page);

    expect(cleared.summary.mistakes_count).toBe(0);

    await openQuiz(page);

    await answerAllQuestions(page, [
      false, true, true, true, true,
    ]);

    await finishQuiz(page);

    const reviews = await getReviews(page);

    expect(reviews.summary).toEqual({
      total_questions: 1,
      mistakes_count: 1,
      bookmarks_count: 0,
    });

    expect(reviews.lessons[0].mistake_question_ids)
      .toEqual([1]);
  });

  test('isolates review data between different users', async ({
    page,
    browser,
  }) => {
    await prepareMixedReview(page);

    const otherContext = await browser.newContext({
      baseURL: 'http://127.0.0.1:3001',
    });

    try {
      const otherPage = await otherContext.newPage();

      await prepareQuizUser(otherPage);

      const otherReviews = await getReviews(otherPage);

      expect(otherReviews.summary).toEqual({
        total_questions: 0,
        mistakes_count: 0,
        bookmarks_count: 0,
      });

      expect(otherReviews.lessons).toEqual([]);

      await openReviewPage(otherPage);

      await expect(
        otherPage.getByRole('heading', {
          name: 'No questions to review',
          exact: true,
        }),
      ).toBeVisible();

      const originalReviews = await getReviews(page);

      expect(originalReviews.summary).toEqual({
        total_questions: 3,
        mistakes_count: 2,
        bookmarks_count: 2,
      });
    } finally {
      await otherContext.close();
    }
  });
});

test('rejects unauthenticated review API access', async ({
  request,
}) => {
  const headers = {
    Accept: 'application/json',
  };

  const lessons = await request.get(
    'http://127.0.0.1:8001/api/reviews/lessons',
    { headers },
  );

  expect(lessons.status()).toBe(401);

  const questions = await request.get(
    'http://127.0.0.1:8001/api/reviews/questions',
    { headers },
  );

  expect(questions.status()).toBe(401);

  const start = await request.post(
    'http://127.0.0.1:8001/api/reviews/lessons/1/start',
    {
      headers,
      data: { type: 'all' },
    },
  );

  expect(start.status()).toBe(401);
});
