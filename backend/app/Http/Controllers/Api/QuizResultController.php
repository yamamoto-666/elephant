<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\QuizResult;
use App\Models\UserAnswer;
use Illuminate\Http\Request;


class QuizResultController extends Controller
{
    public function store(Request $request, Lesson $lesson)
    {
        $totalQuestions = $lesson->questions()->count();

        if($totalQuestions === 0) {
            return response()->json([
                'message' => 'This lesson has no question.',
            ], 422);
        }

        $quizResult = new QuizResult([
            'status' => 'in_progress',
            'total_questions' => $totalQuestions,
        ]);

        $quizResult->user()->associate($request->user());
        $quizResult->lesson()->associate($lesson);
        $quizResult->save();

        return response()->json([
            'message' => 'Quiz started successfully',
            'quiz_result_id' => $quizResult->id,
        ],201);
    }

    public function submitAnswer(Request $request, QuizResult $quizResult)
    {
        if($quizResult->user_id !== $request->user()->id) {
            abort(403, 'You cannot answer this quiz.');
        }

        if($quizResult->status !== 'in_progress') {
            abort(409, 'This quiz is not accepting answers.');
        }

        $validated = $request->validate([
            'question_id' => ['required', 'integer', 'exists:questions,id'],
            'answer_id' => ['required', 'integer', 'exists:answers,id'],
        ]);

        $question = $quizResult->lesson
            ->questions()
            ->whereKey($validated['question_id'])
            ->firstOrFail();

        $answer = $question->answers()
            ->whereKey($validated['answer_id'])
            ->firstOrFail();

        if($quizResult->userAnswers()
            ->where('question_id', $question->id)
            ->exists()) {
            abort(409, 'This question has already been answered.');
        }

        $isCorrect = (bool) $answer->is_correct;

        $userAnswer = new UserAnswer();

        $userAnswer->user()->associate($request->user());
        $userAnswer->quizResult()->associate($quizResult);
        $userAnswer->question()->associate($question);
        $userAnswer->answer()->associate($answer);

        $userAnswer->is_correct = $isCorrect;
        
        $userAnswer->save();

        return response()->json([
            'message' => 'Answer saved successfully',
            'is_correct' => $isCorrect,
        ], 201);
    }

    public function show(Request $request, QuizResult $quizResult)
    {
        //所有者確認
        if ($quizResult->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Forbidden.',
            ], 403);
        }

        //クイズの完了状態を確認
        if ($quizResult->status !== 'completed') {
            return response()->json([
                'message' => 'Quiz is not completed.',
            ], 422);
        }

        //関連データを一括取得
        $quizResult->load([
            'userAnswers.question:id,question_text,order_number,explanation',
            'userAnswers.question.correctAnswers:id,question_id,answer_text',
            'userAnswers.answer:id,answer_text',
            'lesson.unit.course',
        ]);

        //回答履歴を問題番号順に並べ替える
        $quizResult->setRelation(
            'userAnswers',
            $quizResult->userAnswers
                ->sortBy('question.order_number')
                ->values()
        );

        //所属コースを確認
        $course = $quizResult->lesson->unit->course;

        //コース内のレッスンを学習順に取得する
        $lessonIds = $course->lessons()
            ->orderBy('units.order_number')
            ->orderBy('units.id')
            ->orderBy('lessons.order_number')
            ->orderBy('lessons.id')
            ->pluck('lessons.id')
            ->values();
        
        //現在のレッスン位置を取得する
        $currentIndex = $lessonIds->search(
            $quizResult->lesson_id
        );

        //次のレッスンIDを取得する
        $nextLessonId = $currentIndex !== false
            ? $lessonIds->get($currentIndex + 1)
            : null;

        //レスポンスを返す
        return response()->json([
            'quiz_result' => $quizResult,
            'navigation' => [
                'course_id' => $course->id,
                'next_lesson_id' => $nextLessonId,
            ],
        ], 200);
    }
}
