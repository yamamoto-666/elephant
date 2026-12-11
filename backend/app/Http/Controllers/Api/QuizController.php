<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\QuizResult;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class QuizController extends Controller
{
    // ==========================================
    // クイズ終了・採点・XP付与 API
    // ==========================================
    public function finish(Request $request, QuizResult $quizResult)
    {
        // 複数のDB更新をまとめて処理
        return DB::transaction(function () use ($request, $quizResult) {

            // ユーザーをロックしてXPの同時更新を制御
            $user = User::whereKey($request->user()->id)
                ->lockForUpdate()
                ->firstOrFail();

            // クイズ結果をロック
            $quizResult = QuizResult::whereKey($quizResult->id)
                ->lockForUpdate()
                ->firstOrFail();

            // クイズの所有者を確認
            if ($quizResult->user_id !== $user->id) {
                return response()->json([
                    'message' => 'Forbidden.',
                ], 403);
            }

            // クイズが進行中か確認
            if ($quizResult->status !== 'in_progress') {
                return response()->json([
                    'message' => 'Quiz is not in progress.',
                ], 422);
            }

            // 回答済み問題数を取得
            $answeredCount = $quizResult->userAnswers()->count();

            // 全問題に回答しているか確認
            if ($answeredCount !== $quizResult->total_questions) {
                return response()->json([
                    'message' => 'Please answer all questions before finishing.',
                ], 422);
            }

            // 正解数を取得
            $correctCount = $quizResult->userAnswers()
                ->where('is_correct', true)
                ->count();

            // 不正解数を計算
            $wrongCount = $answeredCount - $correctCount;

            // スコアを100点満点で計算
            $score = (int) round(
                ($correctCount / $quizResult->total_questions) * 100
            );

            // デフォルトではXPを付与しない
            $earnedXp = 0;

            // 通常クイズのみの場合XPを付与
            if ($quizResult->isNormal()) {
                // 同じレッスンでXPを付与済みか確認
                $previouslyAwarded = QuizResult::where(
                    'user_id', $quizResult->user_id
                )
                    ->where('lesson_id', $quizResult->lesson_id)
                    ->where('quiz_type', QuizResult::TYPE_NORMAL)
                    ->whereNotNull('xp_awarded_at')
                    ->exists();

                // 正解一問につき１０XP（初回のみ付与）
                $earnedXp = $previouslyAwarded
                    ? 0
                    : $correctCount * 10;
            }

            // クイズ結果を更新
            $quizResult->correct_count = $correctCount;
            $quizResult->wrong_count = $wrongCount;
            $quizResult->score = $score;
            $quizResult->status = 'completed';
            $quizResult->completed_at = now();
            $quizResult->xp_earned = $earnedXp;

            // XPが獲得できた場合のみ加算
            if ($earnedXp > 0) {
                $user->increment('xp', $earnedXp);

                $quizResult->xp_awarded_at = now();
            }

            // クイズ結果をDBに保存
            $quizResult->save();

            return response()->json([
                'message' => 'Quiz completed successfully.',
                'quiz_result' => $quizResult,
            ], 200);
        });
    }
}
