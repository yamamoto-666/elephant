<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\QuestionResource;
use App\Models\Lesson;
use App\Models\QuizResult;
use App\Models\User;
use App\Models\UserAnswer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class QuizResultController extends Controller
{
    public function store(Request $request, Lesson $lesson)
    {
        return DB::transaction(function () use ($request, $lesson) {

            // ユーザーをロックする
            $user = User::whereKey($request->user()->id)
                ->lockForUpdate()
                ->firstOrFail();

            // 進行中の通常クイズ区を確認する
            $existingQuiz = QuizResult::query()
                ->where('user_id', $user->id)
                ->where('lesson_id', $lesson->id)
                ->where('quiz_type', QuizResult::TYPE_NORMAL)
                ->where('status', 'in_progress')
                ->orderByDesc('id')
                ->first();

            // 既存のクイズがあれば再利用する
            if ($existingQuiz !== null) {
                return response()->json([
                    'message' => 'Quiz resumed successfully',
                    'quiz_result_id' => $existingQuiz->id,
                ], 200);
            }

            // 問題数を取得する
            $totalQuestions = $lesson->questions()->count();

            if ($totalQuestions === 0) {
                return response()->json([
                    'message' => 'This lessons has no question.',
                ], 422);
            }

            // 新しいクイズを作成する
            $quizResult = new QuizResult([
                'status' => 'in_progress',
                'total_questions' => $totalQuestions,
            ]);

            $quizResult->quiz_type = QuizResult::TYPE_NORMAL;

            $quizResult->user()->associate($user);
            $quizResult->lesson()->associate($lesson);

            $quizResult->save();

            // レスポンスを返す
            return response()->json([
                'message' => 'Quiz started successfully',
                'quiz_result_id' => $quizResult->id,
            ], 201);
        });
    }

    // 進行中の通常クイズを取得
    public function active(Request $request, Lesson $lesson)
    {
        $quizResult = QuizResult::query()
            ->where('user_id', $request->user()->id)
            ->where('lesson_id', $lesson->id)
            ->where('quiz_type', QuizResult::TYPE_NORMAL)
            ->where('status', 'in_progress')
            ->orderByDesc('id')
            ->first();

        return response()->json([
            'quiz_result_id' => $quizResult?->id,
        ], 200);
    }

    // クイズの出題問題を取得
    public function questions(Request $request, QuizResult $quizResult): AnonymousResourceCollection
    {
        // 所有者を確認
        if ($quizResult->user_id !== $request->user()->id) {
            abort(403, 'Forbidden.');
        }

        // クイズの進行状態を確認
        if ($quizResult->status !== 'in_progress') {
            abort(422, 'Quiz is not in progress.');
        }

        // クイズの種類によって出題対象を切り替える
        if ($quizResult->isReview()) {
            $query = $quizResult->questions();
        } else {
            $query = $quizResult->lesson->questions();
        }

        // 問題と選択肢を取得
        $questions = $query
            ->with('answers')
            ->orderBy('questions.order_number')
            ->orderBy('questions.id')
            ->get();

        // 既存のリソースを再利用
        return QuestionResource::collection($questions);
    }

    // クイズの進行状況を取得
    public function session(Request $request, QuizResult $quizResult)
    {
        // 所有者の確認
        if ($quizResult->user_id !== $request->user()->id) {
            abort(403, 'Forbidden.');
        }

        // クイズの進行状況
        if ($quizResult->status !== 'in_progress') {
            abort(422, 'Quiz is not in progress.');
        }

        // 回答済みのデータを取得
        $userAnswers = $quizResult->userAnswers()
            ->get([
                'question_id',
                'answer_id',
                'is_correct',
            ]);

        // 回答済みの問題数
        $answeredCount = $userAnswers->count();

        // 正解数
        $correctCount = $userAnswers
            ->where('is_correct', true)
            ->count();

        // 不正解数
        $wrongCount = $answeredCount - $correctCount;

        // クイズの進行状況を返す
        return response()->json([
            'quiz_result_id' => $quizResult->id,
            'lesson_id' => $quizResult->lesson_id,
            'quiz_type' => $quizResult->quiz_type,
            'status' => $quizResult->status,
            'total_questions' => $quizResult->total_questions,
            'answered_count' => $answeredCount,
            'correct_count' => $correctCount,
            'wrong_count' => $wrongCount,
            'user_answers' => $userAnswers,
        ], 200);
    }

    public function submitAnswer(Request $request, QuizResult $quizResult)
    {
        // 所有者を事前に確認
        if ($quizResult->user_id !== $request->user()->id) {
            abort(403, 'You cannot answer this quiz.');
        }

        return DB::transaction(function () use (
            $request,
            $quizResult
        ) {
            // ① ユーザーを先にロック
            $user = User::whereKey($request->user()->id)
                ->lockForUpdate()
                ->firstOrFail();

            // ② クイズ結果をロック
            $quizResult = QuizResult::whereKey($quizResult->id)
                ->lockForUpdate()
                ->firstOrFail();

            // 所有者を再確認
            if ($quizResult->user_id !== $user->id) {
                abort(403, 'You cannot answer this quiz.');
            }

            // クイズの進行状態を確認
            if ($quizResult->status !== 'in_progress') {
                abort(409, 'This quiz is not accepting answers.');
            }

            // 入力値の検証
            $validated = $request->validate([
                'question_id' => [
                    'required',
                    'integer',
                    'exists:questions,id',
                ],
                'answer_id' => [
                    'required',
                    'integer',
                    'exists:answers,id',
                ],
            ]);

            // クイズ種別による出題対象の切り替え
            if ($quizResult->isReview()) {
                $question = $quizResult->questions()
                    ->whereKey($validated['question_id'])
                    ->firstOrFail();
            } else {
                $question = $quizResult->lesson
                    ->questions()
                    ->whereKey($validated['question_id'])
                    ->firstOrFail();
            }

            // 選択肢が問題に所属しているか確認
            $answer = $question->answers()
                ->whereKey($validated['answer_id'])
                ->firstOrFail();

            // 重複回答の防止
            if ($quizResult->userAnswers()
                ->where('question_id', $question->id)
                ->exists()) {
                abort(409, 'This question has already been answered.');
            }

            // 正誤判定
            $isCorrect = (bool) $answer->is_correct;

            // 回答データの作成
            $userAnswer = new UserAnswer;

            $userAnswer->user()->associate($user);
            $userAnswer->quizResult()->associate($quizResult);
            $userAnswer->question()->associate($question);
            $userAnswer->answer()->associate($answer);

            $userAnswer->is_correct = $isCorrect;

            // 回答を保存
            $userAnswer->save();

            return response()->json([
                'message' => 'Answer saved successfully',
                'is_correct' => $isCorrect,
            ], 201);
        });
    }

    public function show(Request $request, QuizResult $quizResult)
    {
        // 所有者確認
        if ($quizResult->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Forbidden.',
            ], 403);
        }

        // クイズの完了状態を確認
        if ($quizResult->status !== 'completed') {
            return response()->json([
                'message' => 'Quiz is not completed.',
            ], 422);
        }

        // 関連データを一括取得
        $quizResult->load([
            'userAnswers.question:id,question_text,order_number,explanation',
            'userAnswers.question.correctAnswers:id,question_id,answer_text',
            'userAnswers.answer:id,answer_text',
            'lesson.unit.course',
        ]);

        // 回答履歴を問題番号順に並べ替える
        $quizResult->setRelation(
            'userAnswers',
            $quizResult->userAnswers
                ->sortBy('question.order_number')
                ->values()
        );

        // 所属コースを確認
        $course = $quizResult->lesson->unit->course;

        // 復習クイズの場合は次のレッスンへは進まない
        if ($quizResult->isReview()) {
            return response()->Json([
                'quiz_result' => $quizResult,
                'navigation' => [
                    'course_id' => $course->id,
                    'next_lesson_id' => null,
                ],
            ], 200);
        }

        // コース内のレッスンを学習順に取得する
        $lessonIds = $course->lessons()
            ->orderBy('units.order_number')
            ->orderBy('units.id')
            ->orderBy('lessons.order_number')
            ->orderBy('lessons.id')
            ->pluck('lessons.id')
            ->values();

        // 現在のレッスン位置を取得する
        $currentIndex = $lessonIds->search(
            $quizResult->lesson_id
        );

        // 次のレッスンIDを取得する
        $nextLessonId = $currentIndex !== false
            ? $lessonIds->get($currentIndex + 1)
            : null;

        // レスポンスを返す
        return response()->json([
            'quiz_result' => $quizResult,
            'navigation' => [
                'course_id' => $course->id,
                'next_lesson_id' => $nextLessonId,
            ],
        ], 200);
    }
}
