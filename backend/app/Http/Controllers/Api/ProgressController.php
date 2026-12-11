<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\QuizResult;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ProgressController extends Controller
{
    public function index(Request $request)
    {
        // 認証済みユーザーを取得
        $user = $request->user();

        // タイムゾーン
        $validated = $request->validate([
            'timezone' => ['sometimes', 'required', 'string', 'timezone'],
        ]);

        $timezone = $validated['timezone'] ?? 'UTC';

        // 完了済みクイズを取得するクエリ
        $completedQuizzes = QuizResult::where('user_id', $user->id)
            ->where('status', 'completed')
            ->where('quiz_type', QuizResult::TYPE_NORMAL);

        // 完了レッスン数
        $completedLessons = (clone $completedQuizzes)
            ->distinct()
            ->count('lesson_id');

        // 平均スコア
        $averageScore = (clone $completedQuizzes)
            ->avg('score');

        // コース別の学習進捗を取得
        $courseProgress = Course::query()
            ->withCount([
                'lessons as total_lessons',

                'lessons as completed_lessons' => function ($query) use ($user) {
                    $query->whereIn(
                        'lessons.id',
                        QuizResult::query()
                            ->select('lesson_id')
                            ->where('user_id', $user->id)
                            ->where('status', 'completed')
                            ->where('quiz_type', QuizResult::TYPE_NORMAL)
                    );
                },
            ])
            ->orderBy('id')
            ->get()
            ->map(function ($course) {
                $totalLessons = $course->total_lessons;
                $completedLessons = $course->completed_lessons;

                // 進捗率を計算
                $progressPercentage = $totalLessons > 0
                    ? round(($completedLessons / $totalLessons) * 100, 1)
                    : 0;

                return [
                    'course_id' => $course->id,
                    'title' => $course->title,
                    'total_lessons' => $totalLessons,
                    'completed_lessons' => $completedLessons,
                    'progress_percentage' => $progressPercentage,
                ];
            });

        // 学習活動の集計期間
        $today = now($timezone)->startOfDay();
        $startDate = $today->copy()->subDays(6);
        $endDate = $today->copy()->addDay();

        // データベース検索用にUTCへ変換
        $startUtc = $startDate->copy()->utc();
        $endUtc = $endDate->copy()->utc();

        // 過去七日間の日付別学習活動を取得
        $dailyActivity = (clone $completedQuizzes)
            ->where('completed_at', '>=', $startUtc)
            ->where('completed_at', '<', $endUtc)
            ->get(['completed_at', 'xp_earned'])
            ->groupBy(function ($quiz) use ($timezone) {
                return $quiz->completed_at
                    ->copy()
                    ->setTimezone($timezone)
                    ->toDateString();
            });

        // 学習履歴が存在しない日も０で補完
        $learningActivity = [];

        for ($i = 0; $i < 7; $i++) {
            $date = $startDate->copy()
                ->addDay($i)
                ->toDateString();

            $activity = $dailyActivity->get($date);

            $learningActivity[] = [
                'date' => $date,
                'completed_quizzes' => $activity?->count() ?? 0,
                'xp_earned' => (int) ($activity?->sum('xp_earned') ?? 0),
            ];
        }

        // 学習した日付を重複なしで取得
        $studyDates = (clone $completedQuizzes)
            ->whereNotNull('completed_at')
            ->where('completed_at', '<', $endUtc)
            ->orderByDesc('completed_at')
            ->pluck('completed_at')
            ->map(function ($completedAt) use ($timezone) {
                return Carbon::parse($completedAt, 'UTC')
                    ->setTimezone($timezone)
                    ->toDateString();
            })
            ->unique()
            ->values();

        // 連続学習日数の初期値
        $studyStreak = 0;

        // 今日の日付から確認する
        $checkDate = $today->copy();

        // 今日まだ学習していない場合は昨日から確認
        if (! $studyDates->contains($checkDate->toDateString())) {
            $checkDate->subDay();
        }

        // 連続して学習している日数を集計
        foreach ($studyDates as $studyDate) {
            if ($studyDate !== $checkDate->toDateString()) {
                break;
            }

            $studyStreak++;
            $checkDate->subDay();
        }

        // JSONレスポンスを返す
        return response()->json([
            'total_xp' => $user->xp,
            'level' => $user->level,
            'completed_lessons' => $completedLessons,
            'average_score' => round($averageScore ?? 0, 1),
            'course_progress' => $courseProgress,
            'learning_activity' => $learningActivity,
            'study_streak' => $studyStreak,
        ]);
    }
}
