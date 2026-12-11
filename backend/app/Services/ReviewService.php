<?php

namespace App\Services;

use App\Models\Question;
use App\Models\User;
use App\Models\UserAnswer;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ReviewService
{
    // 最新回答が不正解の問題を取得
    public function getMistakes(User $user): Collection
    {
        $rankedAnswers = UserAnswer::query()
            ->select('user_answers.*')
            ->selectRaw('
        ROW_NUMBER() OVER (
          PARTITION BY question_id
          ORDER BY answered_at DESC, id DESC
        ) AS row_number
      ')
            ->where('user_id', $user->id)
            ->whereHas('quizResult', function ($query) use ($user) {
                $query->where('user_id', $user->id)
                    ->where('status', 'completed');
            });

        $latestWrongAnswerIds = DB::query()
            ->fromSub($rankedAnswers, 'ranked_answers')
            ->select('id')
            ->where('row_number', 1)
            ->where('is_correct', false);

        return UserAnswer::query()
            ->where('user_id', $user->id)
            ->whereIn('id', $latestWrongAnswerIds)
            ->with('question.lesson')
            ->orderByDesc('answered_at')
            ->orderByDesc('id')
            ->get();
    }

    // ブックマーク済みの問題を取得
    public function getBookmarks(User $user): Collection
    {
        return $user->questionBookmarks()
            ->with('question.lesson')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();
    }

    // mistakesの問題IDを取得
    public function getMistakeQuestionIds(User $user): Collection
    {
        return $this->getMistakes($user)
            ->pluck('question_id')
            ->unique()
            ->values();
    }

    // bookmarksの問題IDを取得
    public function getBookmarkQuestionIds(User $user): Collection
    {
        return $this->getBookmarks($user)
            ->pluck('question_id')
            ->unique()
            ->values();
    }

    // 復習タイプに応じた問題IDを取得
    public function getReviewQuestionIds(
        User $user,
        string $type = 'all'
    ): Collection {
        return match ($type) {
            'mistakes' => $this->getMistakeQuestionIds($user),
            'bookmarks' => $this->getBookmarkQuestionIds($user),
            'all' => $this->getMistakeQuestionIds($user)
                ->merge($this->getBookmarkQuestionIds($user))
                ->unique()
                ->values(),

            default => throw new \InvalidArgumentException(
                'Invalid review type.'
            ),
        };
    }

    // 復習対象をレッスン単位で集計
    public function getReviewLessons(User $user): array
    {
        // MistakesとBookmarksの問題IDを取得
        $mistakeIds = $this->getMistakeQuestionIds($user);

        $bookmarkIds = $this->getBookmarkQuestionIds($user);

        // 重複を除外した全復習対象
        $allIds = $mistakeIds
            ->merge($bookmarkIds)
            ->unique()
            ->values();

        // 問題と関連するレッスン・コースを取得
        $questions = Question::query()
            ->whereIn('id', $allIds)
            ->with('lesson.unit.course')
            ->orderBy('lesson_id')
            ->orderBy('order_number')
            ->orderBy('id')
            ->get();

        // レッスン単位でグループ化
        $lessons = $questions
            ->groupBy('lesson_id')
            ->map(function ($lessonQuestions) use (
                $mistakeIds,
                $bookmarkIds
            ) {
                $lesson = $lessonQuestions->first()->lesson;

                $course = $lesson->unit->course;

                $questionIds = $lessonQuestions
                    ->pluck('id')
                    ->values();

                $lessonMistakeIds = $questionIds
                    ->intersect($mistakeIds)
                    ->values();

                $lessonBookmarkIds = $questionIds
                    ->intersect($bookmarkIds)
                    ->values();

                return [
                    'lesson_id' => $lesson->id,
                    'lesson_title' => $lesson->title,
                    'course_id' => $course->id,
                    'course_title' => $course->title,

                    'total_questions' => $questionIds->count(),
                    'mistakes_count' => $lessonMistakeIds->count(),
                    'bookmarks_count' => $lessonBookmarkIds->count(),

                    'question_ids' => $questionIds,
                    'mistake_question_ids' => $lessonMistakeIds,
                    'bookmark_question_ids' => $lessonBookmarkIds,
                ];
            })
            ->values();

        return [
            'summary' => [
                'total_questions' => $allIds->count(),
                'mistakes_count' => $mistakeIds->count(),
                'bookmarks_count' => $bookmarkIds->count(),
            ],
            'lessons' => $lessons,
        ];
    }
}
