<?php

use App\Http\Controllers\Api\CourseController;
use App\Http\Controllers\Api\LessonController;
use App\Http\Controllers\Api\ProgressController;
use App\Http\Controllers\Api\QuestionBookmarkController;
use App\Http\Controllers\Api\QuestionController;
use App\Http\Controllers\Api\QuizController;
use App\Http\Controllers\Api\QuizResultController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\UnitController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/courses', [CourseController::class, 'index']);
Route::get('/courses/{course}', [CourseController::class, 'show']);
Route::get('/courses/{course}/units', [UnitController::class, 'index']);
Route::get('/units/{unit}/lessons', [LessonController::class, 'index']);

Route::get('/lessons/{lesson}/questions', [QuestionController::class, 'index']);
Route::post('/questions/{question}/answer', [QuestionController::class, 'submitAnswer']);
Route::get('/progress', [ProgressController::class, 'index'])->middleware('auth:sanctum');
Route::get('/reviews/questions', [ReviewController::class, 'index'])->middleware('auth:sanctum');

// クイズ開始
Route::post('/lessons/{lesson}/quiz/start', [QuizResultController::class, 'store'])->middleware('auth:sanctum');
// 回答保存
Route::post('/quiz-results/{quizResult}/answers', [QuizResultController::class, 'submitAnswer'])->middleware('auth:sanctum');
// クイズ終了
Route::post('/quiz-results/{quizResult}/finish', [QuizController::class, 'finish'])
    ->middleware('auth:sanctum');
// クイズ結果取得API
Route::get('/quiz-results/{quizResult}', [QuizResultController::class, 'show'])
    ->middleware('auth:sanctum');
// クイズの出題問題を取得
Route::get('/quiz-results/{quizResult}/questions', [QuizResultController::class, 'questions'])->middleware('auth:sanctum');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/bookmarks/questions', [QuestionBookmarkController::class, 'index']);
    Route::post('/questions/{question}/bookmark', [QuestionBookmarkController::class, 'store']);
    Route::delete('/questions/{question}/bookmark', [QuestionBookmarkController::class, 'destroy']);
});

// 進行中の通常クイズを取得
Route::get('/lessons/{lesson}/quiz/active', [QuizResultController::class, 'active'])->middleware('auth:sanctum');

// クイズ途中再開のセッションを取得
Route::get('/quiz-results/{quizResult}/session', [QuizResultController::class, 'session'])->middleware('auth:sanctum');

// レビュー
Route::get('/reviews/lessons', [ReviewController::class, 'lessons'])->middleware('auth:sanctum');
// 復習クイズ開始
Route::post('/reviews/lessons/{lesson}/start', [ReviewController::class, 'start'])->middleware('auth:sanctum');
