import { test, expect } from '@playwright/test';

import {
  authenticatedGet,
  authenticatedPost,
} from './helpers/auth';

import {
  LESSON_ID,
  correctAnswers,
  wrongAnswers,
  prepareQuizUser,
  openQuiz,
  answerQuestion,
  answerAllQuestions,
  finishQuiz,
  getQuizResult,
  expectResultCard,
} from './helpers/quiz';

test.describe('Quiz completion and scoring', () => {
  test.beforeEach(async ({ page }) => {
    await prepareQuizUser(page);
    await openQuiz(page);
  });

  test('displays correct answer feedback', async ({ page }) => {
    await answerQuestion(page, correctAnswers[0], true);

    await expect(
      page.getByRole('progressbar', {
        name: 'Quiz progress',
      }),
    ).toHaveAttribute('aria-valuenow', '20');
  });

  test('displays incorrect answer feedback', async ({ page }) => {
    await answerQuestion(page, wrongAnswers[0], false);

    await expect(
      page.getByRole('progressbar', {
        name: 'Quiz progress',
      }),
    ).toHaveAttribute('aria-valuenow', '20');
  });

  test('completes a perfect quiz and earns 50 XP', async ({ page }) => {
    await answerAllQuestions(page, [
      true, true, true, true, true,
    ]);

    const quizId = await finishQuiz(page);

    await expectResultCard(page, 'Correct Answers', '5/5');
    await expectResultCard(page, 'Incorrect Answers', '0/5');
    await expectResultCard(page, 'Accuracy', '100%');
    await expectResultCard(page, 'XP Earned', '+50 XP');

    const result = await getQuizResult(page, quizId);

    expect(result.quiz_result).toMatchObject({
      status: 'completed',
      quiz_type: 'normal',
      total_questions: 5,
      correct_count: 5,
      wrong_count: 0,
      score: 100,
      xp_earned: 50,
    });

    expect(result.quiz_result.user_answers).toHaveLength(5);

    expect(result.quiz_result.completed_at).toBeTruthy();
  });

  test('calculates score and XP for mixed answers', async ({ page }) => {
    await answerAllQuestions(page, [
      true, false, true, false, true,
    ]);

    const quizId = await finishQuiz(page);

    await expectResultCard(page, 'Correct Answers', '3/5');
    await expectResultCard(page, 'Incorrect Answers', '2/5');
    await expectResultCard(page, 'Accuracy', '60%');
    await expectResultCard(page, 'XP Earned', '+30 XP');

    const result = await getQuizResult(page, quizId);

    expect(result.quiz_result).toMatchObject({
      status: 'completed',
      correct_count: 3,
      wrong_count: 2,
      score: 60,
      xp_earned: 30,
    });
  });

  test('completes a quiz with zero correct answers', async ({ page }) => {
    await answerAllQuestions(page, [
      false, false, false, false, false,
    ]);

    const quizId = await finishQuiz(page);

    await expectResultCard(page, 'Correct Answers', '0/5');
    await expectResultCard(page, 'Incorrect Answers', '5/5');
    await expectResultCard(page, 'Accuracy', '0%');
    await expectResultCard(page, 'XP Earned', '+0 XP');

    const result = await getQuizResult(page, quizId);

    expect(result.quiz_result).toMatchObject({
      status: 'completed',
      correct_count: 0,
      wrong_count: 5,
      score: 0,
      xp_earned: 0,
    });
  });

  test('restores a fully answered quiz before finishing', async ({ page }) => {
    await answerAllQuestions(page, [
      true, true, true, true, true,
    ]);

    const before = await authenticatedGet(
      page,
      `/api/lessons/${LESSON_ID}/quiz/active`,
    );

    expect(before.status()).toBe(200);

    const { quiz_result_id: quizId } = await before.json();

    expect(quizId).toEqual(expect.any(Number));

    await page.reload();

    await expect(
      page.getByRole('progressbar', {
        name: 'Quiz progress',
      }),
    ).toHaveAttribute('aria-valuenow', '100');

    await expect(
      page.getByRole('button', {
        name: 'Finish Quiz →',
        exact: true,
      }),
    ).toBeVisible();

    const completedId = await finishQuiz(page);

    expect(completedId).toBe(quizId);

    await expectResultCard(page, 'XP Earned', '+50 XP');
  });

  test('displays review details for incorrect answers', async ({ page }) => {
    await answerAllQuestions(page, [
      false, true, true, true, true,
    ]);

    const quizId = await finishQuiz(page);

    const result = await getQuizResult(page, quizId);

    const wrongAnswer = result.quiz_result.user_answers.find(
      (answer: { is_correct: boolean }) => !answer.is_correct,
    );

    expect(wrongAnswer).toBeTruthy();

    const reviewButton = page.getByRole('button', {
      name: 'Review',
      exact: true,
    });

    await expect(reviewButton).toHaveCount(1);

    await reviewButton.click();

    await expect(
      page.getByRole('heading', { name: 'Your answer', exact: true }),
    ).toBeVisible();

    await expect(
      page.getByRole('heading', { name: 'Correct answer', exact: true }),
    ).toBeVisible();

    await expect(
      page.getByText('✕ さようなら', { exact: true }),
    ).toBeVisible();

    await expect(
      page.getByText('✓ こんにちは', { exact: true }),
    ).toBeVisible();

    if (wrongAnswer.question.explanation) {
      await expect(
        page.getByRole('heading', { name: 'Explanation', exact: true }),
      ).toBeVisible();

      await expect(
        page.getByText(
          wrongAnswer.question.explanation,
          { exact: true },
        ),
      ).toBeVisible();
    }

    await page.getByRole('button', {
      name: 'Close',
      exact: true,
    }).click();

    await expect(
      page.getByRole('heading', { name: 'Your answer', exact: true }),
    ).toHaveCount(0);
  });

  test('rejects finishing the same quiz twice', async ({ page }) => {
    await answerAllQuestions(page, [
      true, true, true, true, true,
    ]);

    const quizId = await finishQuiz(page);

    const before = await authenticatedGet(page, '/api/progress');

    expect(before.status()).toBe(200);

    const initialProgress = await before.json();

    expect(initialProgress.total_xp).toBe(50);

    const duplicate = await authenticatedPost(
      page,
      `/api/quiz-results/${quizId}/finish`,
    );

    expect(duplicate.status()).toBe(422);

    const after = await authenticatedGet(page, '/api/progress');

    expect(after.status()).toBe(200);

    const finalProgress = await after.json();

    expect(finalProgress.total_xp).toBe(50);
  });

  test('does not award XP twice for the same lesson', async ({ page }) => {
    await answerAllQuestions(page, [
      true, true, true, true, true,
    ]);

    const firstQuizId = await finishQuiz(page);

    await expectResultCard(page, 'XP Earned', '+50 XP');

    await openQuiz(page);

    await answerAllQuestions(page, [
      true, true, true, true, true,
    ]);

    const secondQuizId = await finishQuiz(page);

    expect(secondQuizId).not.toBe(firstQuizId);

    await expectResultCard(page, 'Accuracy', '100%');
    await expectResultCard(page, 'XP Earned', '+0 XP');

    const result = await getQuizResult(page, secondQuizId);

    expect(result.quiz_result.xp_earned).toBe(0);

    const progress = await authenticatedGet(page, '/api/progress');

    expect(progress.status()).toBe(200);

    expect((await progress.json()).total_xp).toBe(50);
  });

  test('navigates to the next lesson after completion', async ({ page }) => {
    await answerAllQuestions(page, [
      true, true, true, true, true,
    ]);

    await finishQuiz(page);

    const nextLesson = page.getByRole('link', {
      name: 'Next Lesson →',
      exact: true,
    });

    await expect(nextLesson).toHaveAttribute(
      'href',
      '/lessons/2/quiz',
    );

    await nextLesson.click();

    await expect(page).toHaveURL(/\/lessons\/2\/quiz$/);

    await expect(
      page.getByRole('heading', {
        name: 'Question 1 / 5',
        exact: true,
      }),
    ).toBeVisible();
  });
});
