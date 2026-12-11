//クイズの種類
export type QuizType = 'normal' | 'review';

// ユーザーの回答履歴
export type QuizUserAnswer = {
  id: number;
  question_id: number;
  answer_id: number;
  is_correct: boolean;

  question: {
    id: number;
    question_text: string;
    order_number: number;
    explanation: string | null;

    correct_answers: {
      id: number;
      question_id: number;
      answer_text: string;
    }[];
  };

  answer: {
    id: number;
    answer_text: string;
  };
};

// 完了済みのクイズ結果
export type QuizResultData = {
  id: number;
  lesson_id: number;
  quiz_type: QuizType;
  status: 'completed';
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  score: number;
  xp_earned: number;
  completed_at: string;
  user_answers: QuizUserAnswer[];
};

//画面遷移に必要な情報
export type QuizNavigation = {
  course_id: number;
  next_lesson_id: number | null;
};

// 結果取得APIのレスポンス
export type QuizResultResponse = {
  quiz_result: QuizResultData;
  navigation: QuizNavigation;
};

//進行中のクイズ取得API
export type QuizActiveResponse = {
  quiz_result_id: number | null;
};

//保存済みの回答
export type QuizSessionAnswer = {
  question_id: number;
  answer_id: number;
  is_correct: boolean;
};

//クイズの進行状況取得API
export type QuizSessionResponse = {
  quiz_result_id: number;
  lesson_id: number;
  quiz_type: 'normal' | 'review';
  status: 'in_progress';
  total_questions: number;
  answered_count: number;
  correct_count: number;
  wrong_count: number;
  user_answers: QuizSessionAnswer[];
};