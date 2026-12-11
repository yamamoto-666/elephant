<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\QuizResult;
use App\Services\ReviewService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    public function __construct(
        private readonly ReviewService $reviewService
    ) {}

    public function index(Request $request)
    {
        $user = $request->user();

        $wrongAnswers = $this->reviewService
            ->getMistakes($user);

        return response()->json([
            'wrong_answers' => $wrongAnswers,
        ]);
    }

    // レッスン別の復習対象を取得
    public function lessons(Request $request)
    {
        $user = $request->user();

        $reviews = $this->reviewService
            ->getReviewLessons($user);

        return response()->json($reviews);
    }

    // 復習クイズ開始
    public function start(Request $request, Lesson $lesson)
    {
        // 入力値の検証
        $validated = $request->validate([
            'type' => [
                'sometimes',
                'required',
                'string',
                'in:mistakes,bookmarks,all',
            ],
        ]);

        $user = $request->user();

        $type = $validated['type'] ?? 'all';

        return DB::transaction(function () use (
            $user,
            $lesson,
            $type
        ) {
            // 復習対象の問題IDを取得
            $reviewQuestionIds = $this->reviewService
                ->getReviewQuestionIds($user, $type);

            // 指定レッスンの問題だけに絞る
            $questionIds = $lesson->questions()
                ->whereIn('questions.id', $reviewQuestionIds)
                ->orderBy('order_number')
                ->orderBy('questions.id')
                ->pluck('questions.id');

            // 復習対象が存在しない場合
            if ($questionIds->isEmpty()) {
                return response()->json([
                    'message' => 'No questions available for review.',
                ], 422);
            }

            // 復習クイズ結果を作成
            $quizResult = new QuizResult([
                'status' => 'in_progress',
                'total_questions' => $questionIds->count(),
            ]);

            $quizResult->quiz_type = QuizResult::TYPE_REVIEW;

            $quizResult->user()->associate($user);
            $quizResult->lesson()->associate($lesson);

            $quizResult->save();

            // 出題対象を中間テーブルに保存
            $quizResult->questions()->attach($questionIds->all());

            // レスポンスを返す
            return response()->json([
                'message' => 'Review quiz started successfully.',
                'quiz_result_id' => $quizResult->id,
                'quiz_type' => $quizResult->quiz_type,
                'total_questions' => $quizResult->total_questions,
            ], 201);
        });
    }
}
