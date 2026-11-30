<?php

namespace Tests\Feature;

use App\Models\Answer;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Question;
use App\Models\QuizResult;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\UserAnswer;

class QuizApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_questions_do_not_expose_correct_answers(): void
    {
        $lesson = $this->createLesson();

        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'explanation' => 'Helloは「こんにちは」と言う意味です。',
            'order_number' => 1,
        ]);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'こんにちは',
            'is_correct' => true,
        ]);

        $response = $this->getJson(
            "/api/lessons/{$lesson->id}/questions"
        );

        $response->assertOk();

        $response->assertExactJson([
            'data' => [
                [
                    'id' => $question->id,
                    'question_text' => 'What does Hello mean?',
                    'question_type' => 'multiple_choice',
                    'question_number' => 1,
                    'answers' => [
                        [
                            'id' => $answer->id,
                            'answer_text' => 'こんにちは',
                        ],
                    ],
                ],
            ],
        ]);
    }

    public function test_single_answer_returns_only_expected_fields(): void
    {
        $lesson = $this->createLesson();

        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'こんにちは',
            'is_correct' => true,
        ]);

        $response = $this->postJson(
            "api/questions/{$question->id}/answer",
            [
                'answer_id' => $answer->id,
            ]
        );

        $response->assertOk();

        $response->assertExactJson([
            'question_id' => $question->id,
            'answer_id' => $answer->id,
            'is_correct' => true,
            'message' => 'Answer received successfully',
        ]);
    }

    public function test_single_wrong_answer_returns_false(): void
    {
        $lesson = $this->createLesson();

        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'さようなら',
            'is_correct' => false,
        ]);

        $response = $this->postJson(
            "/api/questions/{$question->id}/answer",
            [
                'answer_id' => $answer->id,
            ]
        );

        $response->assertOk();

        $response->assertExactJson([
            'question_id' => $question->id,
            'answer_id' => $answer->id,
            'is_correct' => false,
            'message' => 'Answer received successfully',
        ]);
    }

    public function test_single_answer_rejects_answer_from_another_question(): void
    {
        $lesson = $this->createLesson();

        $question1 = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        $question2 = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Thank you mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 2,
        ]);

        $answerForQuestion2 = Answer::create([
            'question_id' => $question2->id,
            'answer_text' => 'ありがとう',
            'is_correct' => true,
        ]);

        $response = $this->postJson(
            "/api/questions/{$question1->id}/answer",
            [
                'answer_id' => $answerForQuestion2->id,
            ]
        );

        $response->assertNotFound();
        $response->assertJsonMissingPath('is_correct');
    }

    // ==========================================
    // 1. 未ログインユーザーはクイズを開始できない
    // ==========================================
    public function test_guest_cannot_start_quiz(): void
    {
        $response = $this->postJson('/api/lessons/1/quiz/start');

        $response->assertStatus(401);
    }

    // ==========================================
    // 2. ログイン済みユーザーはクイズを開始できる
    // ==========================================
    public function test_authenticated_user_can_start_quiz(): void
    {
        $user = User::factory()->create();

        $lesson = $this->createLesson();

        Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        // HTTP 201を確認
        $response->assertStatus(201);

        // クイズ結果が保存されたことを確認
        $this->assertDatabaseHas('quiz_results', [
            'user_id' => $user->id,
            'lesson_id' => $lesson->id,
            'status' => 'in_progress',
            'total_questions' => 1,
        ]);
    }

    // ==========================================
    // 3. 問題が0問のレッスンは開始できない
    // ==========================================
    public function test_cannot_start_quiz_without_questions(): void
    {
        $user = User::factory()->create();

        $lesson = $this->createLesson('Empty Lesson');

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        // HTTP 422を確認
        $response->assertStatus(422);

        // クイズ結果が作成されていないことを確認
        $this->assertDatabaseMissing('quiz_results', [
            'user_id' => $user->id,
            'lesson_id' => $lesson->id,
        ]);
    }

    // ==========================================
    // 4. 未ログインユーザーは回答できない
    // ==========================================
    public function test_guest_cannot_submit_answer(): void
    {
        $response = $this->postJson('/api/quiz-results/1/answers', [
            'question_id' => 1,
            'answer_id' => 1,
        ]);

        $response->assertStatus(401);
    }

    // ==========================================
    // 5. 回答保存・採点・XP付与・再挑戦
    // ==========================================
    public function test_authenticated_user_can_submit_answer(): void
    {
        // --------------------------------------
        // テストデータを作成
        // --------------------------------------
        $user = User::factory()->create();

        $lesson = $this->createLesson();

        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        $answer = new Answer;
        $answer->question_id = $question->id;
        $answer->answer_text = 'こんにちは';
        $answer->is_correct = true;
        $answer->save();

        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'in_progress';
        $quizResult->total_questions = 1;
        $quizResult->save();

        // --------------------------------------
        // ① 回答保存のテスト
        // --------------------------------------
        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/quiz-results/{$quizResult->id}/answers", [
                'question_id' => $question->id,
                'answer_id' => $answer->id,
            ]);

        $response->assertStatus(201);
        $response->assertJsonPath('is_correct', true);

        $this->assertDatabaseHas('user_answers', [
            'user_id' => $user->id,
            'quiz_result_id' => $quizResult->id,
            'question_id' => $question->id,
            'answer_id' => $answer->id,
            'is_correct' => true,
        ]);
    }

    // ==========================================
    // 6. 未ログインユーザーはクイズを終了できない
    // ==========================================
    public function test_guest_cannot_finish_quiz(): void
    {
        $response = $this->postJson('/api/quiz-results/1/finish');

        $response->assertStatus(401);
    }

    // ==========================================
    // 7. 他人のクイズには回答できない
    // ==========================================
    public function test_cannot_answer_another_users_quiz(): void
    {
        // クイズの所有者
        $owner = User::factory()->create();

        // 別のユーザー
        $otherUser = User::factory()->create();

        // レッスンを作成
        $lesson = $this->createLesson();

        // 所有者のクイズを作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $owner->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'in_progress';
        $quizResult->total_questions = 1;
        $quizResult->save();

        // 他人のクイズへの回答を試みる
        $response = $this->actingAs($otherUser, 'sanctum')
            ->postJson("/api/quiz-results/{$quizResult->id}/answers", [
                'question_id' => 1,
                'answer_id' => 1,
            ]);

        // HTTP 403を確認
        $response->assertStatus(403);

        // 回答履歴が作成されていないことを確認
        $this->assertDatabaseCount('user_answers', 0);
    }

    // ==========================================
    // 共通処理：テスト用レッスンを作成
    // ==========================================
    private function createLesson(string $title = 'Hello'): Lesson
    {
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        $lesson = Lesson::create([
            'unit_id' => $unit->id,
            'title' => $title,
            'order_number' => 1,
        ]);

        return $lesson;
    }

    public function test_cannot_submit_duplicate_answer(): void
    {
        // ユーザーとレッスンを作成
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        // 問題を作成
        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        // 正解の選択肢を作成
        $answer = new Answer;
        $answer->question_id = $question->id;
        $answer->answer_text = 'こんにちは';
        $answer->is_correct = true;
        $answer->save();

        // 進行中のクイズを作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'in_progress';
        $quizResult->total_questions = 1;
        $quizResult->save();

        $url = "/api/quiz-results/{$quizResult->id}/answers";

        $payload = [
            'question_id' => $question->id,
            'answer_id' => $answer->id,
        ];

        // 1回目は保存できる
        $firstResponse = $this->actingAs($user, 'sanctum')
            ->postJson($url, $payload);

        $firstResponse->assertStatus(201);

        // 2回目は拒否される
        $secondResponse = $this->postJson($url, $payload);

        $secondResponse->assertStatus(409);

        // DBには回答履歴が1件だけ存在する
        $this->assertDatabaseCount('user_answers', 1);
    }

    public function test_finishing_quiz_calculates_score_and_awards_xp(): void
    {
        // ユーザーとレッスンを作成
        $user = User::factory()->create(['xp' => 0]);
        $lesson = $this->createLesson();

        // 問題を作成
        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'Whata does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        // 正解の選択肢作成
        $answer = new Answer;
        $answer->question_id = $question->id;
        $answer->answer_text = 'こんにちは';
        $answer->is_correct = true;
        $answer->save();

        // クイズ開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        $quizResultId = $startResponse->json('quiz_result_id');

        // 問題に回答
        $answerResponse = $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question->id,
                'answer_id' => $answer->id,
            ]
        );

        $answerResponse->assertStatus(201);

        // クイズを終了
        $finishResponse = $this->postJson(
            "/api/quiz-results/{$quizResultId}/finish"
        );

        // APIレスポンスを検証
        $finishResponse->assertStatus(200);
        $finishResponse->assertJsonPath('quiz_result.score', 100);
        $finishResponse->assertJsonPath('quiz_result.xp_earned', 10);
        $finishResponse->assertJsonPath('quiz_result.status', 'completed');

        // DBのクイズ結果を検証
        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResultId,
            'correct_count' => 1,
            'wrong_count' => 0,
            'score' => 100,
            'xp_earned' => 10,
            'status' => 'completed',
        ]);

        // ユーザーの累計XPを検証
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'xp' => 10,
        ]);
    }

    public function test_cannot_finish_another_users_quiz(): void
    {
        // 二人のユーザーを作成
        $owner = User::factory()->create(['xp' => 0]);
        $otherUser = User::factory()->create(['xp' => 0]);

        // レッスンを作成
        $lesson = $this->createLesson();

        // ユーザーAの進行中のクイズを作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $owner->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'in_progress';
        $quizResult->total_questions = 1;
        $quizResult->save();

        // ユーザーBがクイズを終了しようとすると
        $response = $this->actingAs($otherUser, 'sanctum')
            ->postJson("/api/quiz-results/{$quizResult->id}/finish");

        // 操作権限がないので拒否
        $response->assertStatus(403);

        // クイズが進行中のままであることを確認
        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResult->id,
            'status' => 'in_progress',
        ]);

        // 所有者のXPが変更されていないことを確認
        $this->assertDatabaseHas('users', [
            'id' => $owner->id,
            'xp' => 0,
        ]);
    }

    public function test_cannot_finish_completed_quiz_twice(): void
    {
        // 10XPを持つユーザーを作成
        $user = User::factory()->create([
            'xp' => 10,
        ]);

        // テスト用レッスンを作成
        $lesson = $this->createLesson();

        // テスト済みレッスンを作成
        $quizResult = new QuizResult;

        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 1;

        $quizResult->save();

        // 完了済みのクイズ終了APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/quiz-results/{$quizResult->id}/finish");

        // HTTP 422を検証
        $response->assertStatus(422);

        // クイズの状態が変わっていないことを検証
        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResult->id,
            'status' => 'completed',
        ]);

        // ユーザーのXPが増えて意なことを検証
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'xp' => 10,
        ]);
    }

    public function test_retrying_same_lesson_does_not_award_xp_again(): void
    {
        // ① すでに10 XPを持つユーザー
        $user = User::factory()->create(['xp' => 10]);

        $lesson = $this->createLesson();

        // ② 問題を作成
        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        // ③ 正解の選択肢を作成
        $answer = new Answer;
        $answer->question_id = $question->id;
        $answer->answer_text = 'こんにちは';
        $answer->is_correct = true;
        $answer->save();

        // ④ 過去にXPを獲得したクイズ結果を準備
        $previousQuiz = new QuizResult;
        $previousQuiz->user_id = $user->id;
        $previousQuiz->lesson_id = $lesson->id;
        $previousQuiz->status = 'completed';
        $previousQuiz->total_questions = 1;
        $previousQuiz->correct_count = 1;
        $previousQuiz->score = 100;
        $previousQuiz->xp_earned = 10;
        $previousQuiz->xp_awarded_at = now();
        $previousQuiz->save();

        // ⑤ 同じレッスンで新しいクイズを開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        $startResponse->assertStatus(201);

        $newQuizId = $startResponse->json('quiz_result_id');

        // ⑥ 新しいクイズに回答
        $answerResponse = $this->postJson(
            "/api/quiz-results/{$newQuizId}/answers",
            [
                'question_id' => $question->id,
                'answer_id' => $answer->id,
            ]
        );

        $answerResponse->assertStatus(201);

        // ⑦ 新しいクイズを終了
        $finishResponse = $this->postJson(
            "/api/quiz-results/{$newQuizId}/finish"
        );

        $finishResponse->assertStatus(200);

        // ⑧ 再挑戦でも100点
        $finishResponse->assertJsonPath('quiz_result.score', 100);

        // ⑨ XPは追加されない
        $finishResponse->assertJsonPath('quiz_result.xp_earned', 0);

        // ⑩ 累計XPも10のまま
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'xp' => 10,
        ]);
    }

    public function test_cannot_finish_quiz_with_unanswered_questions(): void
    {
        // ユーザーを作成
        $user = User::factory()->create([
            'xp' => 0,
        ]);

        // レッスンを作成
        $lesson = $this->createLesson();

        // 問題を１問作成
        Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        // クイズを開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        $startResponse->assertStatus(201);

        $quizResultId = $startResponse->json('quiz_result_id');

        // 回答せずにクイズを終了せずに試みる
        $finishResponse = $this->postJson(
            "/api/quiz-results/{$quizResultId}/finish"
        );

        // クイズは進行中のまま
        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResultId,
            'status' => 'in_progress',
        ]);

        // xpも増えていない
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'xp' => 0,
        ]);
    }

    public function test_cannot_finish_partially_answered_quiz(): void
    {
        // ユーザーとレッスンを作成
        $user = User::factory()->create(['xp' => 0]);
        $lesson = $this->createLesson();

        // １問目
        $question1 = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        // ２問目
        $question2 = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Thank you mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 2,
        ]);

        // １問目の正解を作成
        $answer = new Answer;
        $answer->question_id = $question1->id;
        $answer->answer_text = 'こんにちは';
        $answer->is_correct = true;
        $answer->save();

        // クイズを開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        $startResponse->assertStatus(201);

        $quizResultId = $startResponse->json('quiz_result_id');

        // １問目だけ回答
        $answerResponse = $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question1->id,
                'answer_id' => $answer->id,
            ]
        );

        // ２問目に回答せずに終了しようとする
        $finishResponse = $this->postJson(
            "/api/quiz-results/{$quizResultId}/finish"
        );

        // 終了できないことを確認
        $finishResponse->assertStatus(422);

        // クイズは進行中のまま
        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResultId,
            'total_questions' => 2,
            'status' => 'in_progress',
        ]);

        // xpは付与されない
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'xp' => 0,
        ]);
    }

    public function test_cannot_submit_answer_from_another_question(): void
    {
        // ユーザーとレッスン
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        // １問目
        $question1 = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        // ２問目
        $question2 = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Thank you mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 2,
        ]);

        // ２問目の正解を作成
        $answer = new Answer;
        $answer->question_id = $question2->id;
        $answer->answer_text = 'ありがとう';
        $answer->is_correct = true;
        $answer->save();

        // クイズ開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson("/api/lessons/{$lesson->id}/quiz/start");

        $startResponse->assertStatus(201);
        $quizResultId = $startResponse->json('quiz_result_id');

        // 問題１に対して、問題２の選択肢を送信
        $response = $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question1->id,
                'answer_id' => $answer->id,
            ]
        );

        // 不正な組み合わせなので拒否
        $response->assertStatus(404);

        // 回答が保存されていないことを確認
        $this->assertDatabaseMissing('user_answers', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question1->id,
        ]);
    }

    public function test_user_can_view_own_completed_quiz_result()
    {
        //ユーザーとレッスンを作成
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        //完了済みのクイズ結果を作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 5;
        $quizResult->correct_count= 4;
        $quizResult->wrong_count = 1;
        $quizResult->score = 80;
        $quizResult->xp_earned = 40;
        $quizResult->completed_at = now();
        $quizResult->save();

        //結果取得APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");
        
        //レスポンスを検証
        $response->assertOk();
        $response->assertJsonPath('quiz_result.id', $quizResult->id);
        $response->assertJsonPath('quiz_result.status', 'completed');
        $response->assertJsonPath('quiz_result.total_questions', 5);
        $response->assertJsonPath('quiz_result.correct_count', 4);
        $response->assertJsonPath('quiz_result.wrong_count', 1);
        $response->assertJsonPath('quiz_result.xp_earned', 40);
    }

    public function test_guest_cannot_view_quiz_result(): void
    {
        $response = $this->getJson('/api/quiz-results/1');

        $response->assertUnauthorized();
    }

    public function test_user_cannot_view_another_users_quiz_result(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $lesson = $this->createLesson();

        $quizResult = new QuizResult;
        $quizResult->user_id = $owner->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 1;
        $quizResult->save();

        $response = $this->actingAs($otherUser, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");

        $response->assertForbidden();
    }

    public function test_quiz_result_not_found(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/quiz-results/999999');

        $response->assertNotFound();
    }
    public function test_user_cannot_view_in_progress_quiz_result(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'in_progress';
        $quizResult->total_questions = 5;
        $quizResult->save();

        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");

        $response->assertUnprocessable();
    }

    public function test_quiz_result_includes_user_answers(): void
    {
        // Arrange：テストデータの準備
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'order_number' => 1,
        ]);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'こんにちは',
            'is_correct' => true,
        ]);

        // 完了済みのクイズ結果を作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 1;
        $quizResult->correct_count = 1;
        $quizResult->wrong_count = 0;
        $quizResult->score = 100;
        $quizResult->xp_earned = 10;
        $quizResult->completed_at = now();
        $quizResult->save();

        // 回答履歴を作成
        $userAnswer = new UserAnswer;
        $userAnswer->user_id = $user->id;
        $userAnswer->quiz_result_id = $quizResult->id;
        $userAnswer->question_id = $question->id;
        $userAnswer->answer_id = $answer->id;
        $userAnswer->is_correct = true;
        $userAnswer->answered_at = now();
        $userAnswer->save();

        // Act：結果取得APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonCount(
            1,
            'quiz_result.user_answers'
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.question.id',
            $question->id
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.question.question_text',
            'What does Hello mean?'
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.question.order_number',
            1
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.answer.id',
            $answer->id
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.answer.answer_text',
            'こんにちは'
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.is_correct',
            true
        );
    }

    public function test_quiz_result_answers_are_ordered_by_question_number(): void
    {
        // Arrange：ユーザーとレッスンを作成
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        // 完了済みのクイズ結果を作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 3;
        $quizResult->correct_count = 3;
        $quizResult->wrong_count = 0;
        $quizResult->score = 100;
        $quizResult->xp_earned = 30;
        $quizResult->completed_at = now();
        $quizResult->save();

        // 問題と回答を意図的に順不同で作成
        foreach ([3, 1, 2] as $number) {
            $question = Question::create([
                'lesson_id' => $lesson->id,
                'question_text' => "Question {$number}",
                'question_type' => 'multiple_choice',
                'order_number' => $number,
            ]);

            $answer = Answer::create([
                'question_id' => $question->id,
                'answer_text' => "Answer {$number}",
                'is_correct' => true,
            ]);

            $userAnswer = new UserAnswer;
            $userAnswer->user_id = $user->id;
            $userAnswer->quiz_result_id = $quizResult->id;
            $userAnswer->question_id = $question->id;
            $userAnswer->answer_id = $answer->id;
            $userAnswer->is_correct = true;
            $userAnswer->answered_at = now();
            $userAnswer->save();
        }

        // Act：結果取得APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonCount(
            3,
            'quiz_result.user_answers'
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.question.order_number',
            1
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.1.question.order_number',
            2
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.2.question.order_number',
            3
        );
    }

    public function test_quiz_result_includes_correct_answers_and_explanation(): void
    {
        // Arrange：テストデータの準備
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question = Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What does Hello mean?',
            'question_type' => 'multiple_choice',
            'explanation' => 'Helloは「こんにちは」という意味です。',
            'order_number' => 1,
        ]);

        // 正解の選択肢
        $correctAnswer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'こんにちは',
            'is_correct' => true,
        ]);

        // 不正解の選択肢
        $wrongAnswer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'さようなら',
            'is_correct' => false,
        ]);

        // 完了済みのクイズ結果
        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 1;
        $quizResult->correct_count = 0;
        $quizResult->wrong_count = 1;
        $quizResult->score = 0;
        $quizResult->xp_earned = 0;
        $quizResult->completed_at = now();
        $quizResult->save();

        // ユーザーが不正解を選択した履歴
        $userAnswer = new UserAnswer;
        $userAnswer->user_id = $user->id;
        $userAnswer->quiz_result_id = $quizResult->id;
        $userAnswer->question_id = $question->id;
        $userAnswer->answer_id = $wrongAnswer->id;
        $userAnswer->is_correct = false;
        $userAnswer->answered_at = now();
        $userAnswer->save();

        // Act：結果取得APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");

        // Assert：レスポンスの検証
        $response->assertOk();

        $response->assertJsonPath(
            'quiz_result.user_answers.0.is_correct',
            false
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.answer.id',
            $wrongAnswer->id
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.answer.answer_text',
            'さようなら'
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.question.explanation',
            'Helloは「こんにちは」という意味です。'
        );

        $response->assertJsonCount(
            1,
            'quiz_result.user_answers.0.question.correct_answers'
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.question.correct_answers.0.id',
            $correctAnswer->id
        );

        $response->assertJsonPath(
            'quiz_result.user_answers.0.question.correct_answers.0.answer_text',
            'こんにちは'
        );
    }

    public function test_quiz_result_returns_next_lesson_in_same_unit(): void
    {
        // Arrange：ユーザーと現在のレッスンを作成
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        // 所属UnitとCourseを取得
        $unit = $lesson->unit;
        $course = $unit->course;

        // Lesson 3を先に作成
        $thirdLesson = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Good night',
            'order_number' => 3,
        ]);

        // Lesson 2を後から作成
        $nextLesson = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Good morning',
            'order_number' => 2,
        ]);

        // 完了済みのクイズ結果を作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 1;
        $quizResult->correct_count = 1;
        $quizResult->wrong_count = 0;
        $quizResult->score = 100;
        $quizResult->xp_earned = 10;
        $quizResult->completed_at = now();
        $quizResult->save();

        // Act：結果取得APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonPath(
            'navigation.course_id',
            $course->id
        );

        $response->assertJsonPath(
            'navigation.next_lesson_id',
            $nextLesson->id
        );
    }

    public function test_quiz_result_returns_next_lesson_in_next_unit(): void
    {
        // Arrange：ユーザーと現在のレッスンを作成
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        // 現在のUnitとCourseを取得
        $unit = $lesson->unit;
        $course = $unit->course;

        // 次のUnitを作成
        $nextUnit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Daily Conversation',
            'order_number' => 2,
        ]);

        // 次のUnitの2番目のレッスンを先に作成
        Lesson::create([
            'unit_id' => $nextUnit->id,
            'title' => 'Nice to meet you',
            'order_number' => 2,
        ]);

        // 次のUnitの最初のレッスンを作成
        $nextLesson = Lesson::create([
            'unit_id' => $nextUnit->id,
            'title' => 'How are you?',
            'order_number' => 1,
        ]);

        // 完了済みのクイズ結果を作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 1;
        $quizResult->correct_count = 1;
        $quizResult->wrong_count = 0;
        $quizResult->score = 100;
        $quizResult->xp_earned = 10;
        $quizResult->completed_at = now();
        $quizResult->save();

        // Act：結果取得APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonPath(
            'navigation.course_id',
            $course->id
        );

        $response->assertJsonPath(
            'navigation.next_lesson_id',
            $nextLesson->id
        );
    }

    public function test_quiz_result_returns_null_for_last_lesson(): void
    {
        // Arrange：ユーザーとレッスンを作成
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $course = $lesson->unit->course;

        // 別のCourseを作成
        $otherCourse = Course::create([
            'title' => 'Business English',
            'description' => 'Learn business English.',
            'difficulty' => 'beginner',
        ]);

        // 別のCourseのUnitを作成
        $otherUnit = Unit::create([
            'course_id' => $otherCourse->id,
            'title' => 'Business Greetings',
            'order_number' => 1,
        ]);

        // 別のCourseのLessonを作成
        Lesson::create([
            'unit_id' => $otherUnit->id,
            'title' => 'Business Introduction',
            'order_number' => 1,
        ]);

        // 完了済みのクイズ結果を作成
        $quizResult = new QuizResult;
        $quizResult->user_id = $user->id;
        $quizResult->lesson_id = $lesson->id;
        $quizResult->status = 'completed';
        $quizResult->total_questions = 1;
        $quizResult->correct_count = 1;
        $quizResult->wrong_count = 0;
        $quizResult->score = 100;
        $quizResult->xp_earned = 10;
        $quizResult->completed_at = now();
        $quizResult->save();

        // Act：結果取得APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/quiz-results/{$quizResult->id}");

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonPath(
            'navigation.course_id',
            $course->id
        );

        $response->assertJsonStructure([
            'navigation' => [
                'next_lesson_id',
            ],
        ]);

        $response->assertJsonPath(
            'navigation.next_lesson_id',
            null
        );
    }
}