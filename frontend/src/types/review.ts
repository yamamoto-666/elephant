// 復習対象の種類
export type ReviewType = 'all' | 'mistakes' | 'bookmarks';

// 復習対象の集計情報
export type ReviewSummary = {
  total_questions: number;
  mistakes_count: number;
  bookmarks_count: number;
};

// レッスン単位の復習情報
export type ReviewLesson = {
  lesson_id: number;
  lesson_title: string;
  course_id: number;
  course_title: string;

  total_questions: number;
  mistakes_count: number;
  bookmarks_count: number;

  question_ids: number[];
  mistake_question_ids: number[];
  bookmark_question_ids: number[];
};

// 復習レッスン一覧APIのレスポンス
export type ReviewLessonsResponse = {
  summary: ReviewSummary;
  lessons: ReviewLesson[];
};

// 復習クイズ開始APIのレスポンス
export type ReviewStartResponse = {
  message: string;
  quiz_result_id: number;
  quiz_type: 'review';
  total_questions: number;
};
