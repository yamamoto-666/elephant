import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import QuizResult from './QuizResult';
import type {
  QuizResultData,
  QuizNavigation,
  QuizUserAnswer,
} from '@/types/quiz';

const userAnswers = [
  {
    id: 1,
    question_id: 101,
    answer_id: 1001,
    is_correct: true,
    question: {
      id: 101,
      question_text: 'What is the meaning of Hello?',
      order_number: 1,
      explanation: 'Hello is a greeting.',
      correct_answers: [
        {
          id: 1001,
          question_id: 101,
          answer_text: 'A greeting',
        },
      ],
    },
    answer: {
      id: 1001,
      answer_text: 'A greeting',
    },
  },
  {
    id: 2,
    question_id: 102,
    answer_id: 1003,
    is_correct: false,
    question: {
      id: 102,
      question_text: 'What is the past tense of go?',
      order_number: 2,
      explanation: 'The past tense of go is went.',
      correct_answers: [
        {
          id: 1002,
          question_id: 102,
          answer_text: 'Went',
        },
      ],
    },
    answer: {
      id: 1003,
      answer_text: 'Go',
    },
  },
  {
    id: 3,
    question_id: 103,
    answer_id: 1006,
    is_correct: false,
    question: {
      id: 103,
      question_text: 'Choose a greeting.',
      order_number: 3,
      explanation: null,
      correct_answers: [
        {
          id: 1004,
          question_id: 103,
          answer_text: 'Hello',
        },
        {
          id: 1005,
          question_id: 103,
          answer_text: 'Hi',
        },
      ],
    },
    answer: {
      id: 1006,
      answer_text: 'Apple',
    },
  },
] satisfies QuizUserAnswer[];

const result = {
  id: 1,
  lesson_id: 42,
  quiz_type: 'normal',
  status: 'completed',
  total_questions: 3,
  correct_count: 1,
  wrong_count: 2,
  score: 33,
  xp_earned: 10,
  completed_at: '2026-12-17T12:00:00Z',
  user_answers: userAnswers,
} satisfies QuizResultData;

const navigation = {
  course_id: 7,
  next_lesson_id: 43,
} satisfies QuizNavigation;

function renderResult(
  resultOverrides: Partial<QuizResultData> = {},
  navigationOverrides: Partial<QuizNavigation> = {}
) {
  return render(
    <QuizResult
      result={{ ...result, ...resultOverrides }}
      navigation={{ ...navigation, ...navigationOverrides }}
    />
  );
}

describe('QuizResult', () => {
  it('renders the normal quiz completion message', () => {
    renderResult();

    expect(
      screen.getByRole('heading', { name: 'Great job!' })
    ).toBeInTheDocument();

    expect(
      screen.getByText('You completed the lesson.')
    ).toBeInTheDocument();
  });

  it('renders the review quiz completion message', () => {
    renderResult({ quiz_type: 'review' });

    expect(
      screen.getByText('You completed the review.')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('You completed the lesson.')
    ).not.toBeInTheDocument();
  });

  it('renders the correct answer count', () => {
    renderResult();

    expect(
      screen.getByRole('heading', {
        name: 'Correct Answers',
      })
    ).toBeInTheDocument();

    expect(screen.getByText('1/3')).toBeInTheDocument();
  });

  it('renders the incorrect answer count', () => {
    renderResult();

    expect(
      screen.getByRole('heading', {
        name: 'Incorrect Answers',
      })
    ).toBeInTheDocument();

    expect(screen.getByText('2/3')).toBeInTheDocument();
  });

  it('renders the earned XP', () => {
    renderResult();

    expect(
      screen.getByRole('heading', {
        name: 'XP Earned',
      })
    ).toBeInTheDocument();

    expect(screen.getByText('+10 XP')).toBeInTheDocument();
  });

  it('rounds one correct answer out of three to 33 percent', () => {
    renderResult();

    expect(screen.getByText('33%')).toBeInTheDocument();
  });

  it('rounds two correct answers out of three to 67 percent', () => {
    renderResult({
      correct_count: 2,
      wrong_count: 1,
      score: 67,
      user_answers: [
        userAnswers[0],
        {
          ...userAnswers[1],
          is_correct: true,
          answer_id: 1002,
          answer: { id: 1002, answer_text: 'Went' },
        },
        userAnswers[2],
      ],
    });

    expect(screen.getByText('67%')).toBeInTheDocument();
  });

  it('renders 100 percent for a perfect score', () => {
    renderResult({
      total_questions: 1,
      correct_count: 1,
      wrong_count: 0,
      score: 100,
      user_answers: [userAnswers[0]],
    });

    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('avoids division by zero when there are no questions', () => {
    renderResult({
      total_questions: 0,
      correct_count: 0,
      wrong_count: 0,
      score: 0,
      xp_earned: 0,
      user_answers: [],
    });

    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('+0 XP')).toBeInTheDocument();

    expect(screen.queryByText(/NaN|Infinity/))
      .not.toBeInTheDocument();
  });

  it('renders the answer review heading', () => {
    renderResult();

    expect(
      screen.getByRole('heading', {
        name: 'Review your answers',
      })
    ).toBeInTheDocument();
  });

  it('renders all question numbers and question texts', () => {
    renderResult();

    for (const userAnswer of userAnswers) {
      expect(
        screen.getByText(
          `Q${userAnswer.question.order_number}. ${userAnswer.question.question_text}`
        )
      ).toBeInTheDocument();
    }
  });

  it('renders correct and incorrect answer indicators', () => {
    renderResult();

    expect(
      screen.getAllByText('\u2713', { exact: true })
    ).toHaveLength(1);

    expect(
      screen.getAllByText('\u2715', { exact: true })
    ).toHaveLength(2);
  });

  it('renders review buttons only for incorrect answers', () => {
    renderResult();

    expect(
      screen.getAllByRole('button', { name: 'Review' })
    ).toHaveLength(2);
  });

  it('hides answer details initially', () => {
    renderResult();

    expect(
      screen.queryByRole('heading', {
        name: 'Your answer',
      })
    ).not.toBeInTheDocument();

    for (const button of screen.getAllByRole('button', {
      name: 'Review',
    })) {
      expect(button).toHaveAttribute('aria-expanded', 'false');
    }
  });

  it('opens answer details when Review is clicked', async () => {
    const user = userEvent.setup();

    renderResult();

    await user.click(
      screen.getAllByRole('button', { name: 'Review' })[0]
    );

    expect(
      screen.getByRole('button', { name: 'Close' })
    ).toHaveAttribute('aria-expanded', 'true');

    expect(
      screen.getByRole('heading', { name: 'Your answer' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Correct answer' })
    ).toBeInTheDocument();
  });

  it('renders the selected answer and correct answer', async () => {
    const user = userEvent.setup();

    renderResult();

    await user.click(
      screen.getAllByRole('button', { name: 'Review' })[0]
    );

    expect(
      screen.getByText('\u2715 Go')
    ).toBeInTheDocument();

    expect(
      screen.getByText('\u2713 Went')
    ).toBeInTheDocument();
  });

  it('renders the explanation when available', async () => {
    const user = userEvent.setup();

    renderResult();

    await user.click(
      screen.getAllByRole('button', { name: 'Review' })[0]
    );

    expect(
      screen.getByRole('heading', { name: 'Explanation' })
    ).toBeInTheDocument();

    expect(
      screen.getByText('The past tense of go is went.')
    ).toBeInTheDocument();
  });

  it('renders all correct answers and omits a missing explanation', async () => {
    const user = userEvent.setup();

    renderResult();

    await user.click(
      screen.getAllByRole('button', { name: 'Review' })[1]
    );

    expect(
      screen.getByText('\u2713 Hello')
    ).toBeInTheDocument();

    expect(
      screen.getByText('\u2713 Hi')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Explanation',
      })
    ).not.toBeInTheDocument();
  });

  it('closes answer details when Close is clicked', async () => {
    const user = userEvent.setup();

    renderResult();

    await user.click(
      screen.getAllByRole('button', { name: 'Review' })[0]
    );

    await user.click(
      screen.getByRole('button', { name: 'Close' })
    );

    expect(
      screen.queryByRole('heading', {
        name: 'Your answer',
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getAllByRole('button', { name: 'Review' })
    ).toHaveLength(2);
  });

  it('keeps only one answer detail panel open at a time', async () => {
    const user = userEvent.setup();

    renderResult();

    await user.click(
      screen.getAllByRole('button', { name: 'Review' })[0]
    );

    await user.click(
      screen.getByRole('button', { name: 'Review' })
    );

    expect(
      screen.queryByText('\u2713 Went')
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('\u2713 Hello')
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole('heading', {
        name: 'Your answer',
      })
    ).toHaveLength(1);
  });

  it('links back to the course for a normal quiz', () => {
    renderResult();

    expect(
      screen.getByRole('link', { name: /Back to Course/ })
    ).toHaveAttribute('href', '/courses/7');
  });

  it('links to the next lesson when one exists', () => {
    renderResult();

    expect(
      screen.getByRole('link', { name: /Next Lesson/ })
    ).toHaveAttribute('href', '/lessons/43/quiz');
  });

  it('hides the next lesson link when no next lesson exists', () => {
    renderResult({}, { next_lesson_id: null });

    expect(
      screen.queryByRole('link', { name: /Next Lesson/ })
    ).not.toBeInTheDocument();
  });

  it('links only to review navigation in review mode', () => {
    renderResult({ quiz_type: 'review' });

    expect(
      screen.getByRole('link', { name: /Back to Review/ })
    ).toHaveAttribute('href', '/review');

    expect(
      screen.queryByRole('link', { name: /Back to Course/ })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('link', { name: /Next Lesson/ })
    ).not.toBeInTheDocument();
  });
});
