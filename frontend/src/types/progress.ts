export type CourseProgress = {
  course_id: number;
  title: string;
  total_lessons: number;
  completed_lessons: number;
  progress_percentage: number;
};

export type LearningActivity = {
  date: string;
  completed_quizzes: number;
  xp_earned: number;
};

export type ProgressResponse = {
  total_xp: number;
  level: number;
  completed_lessons: number;
  average_score: number;
  course_progress: CourseProgress[];
  learning_activity: LearningActivity[];
  study_streak: number;
};