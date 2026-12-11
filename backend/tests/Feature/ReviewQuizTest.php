<?php

namespace Tests\Feature;

use App\Models\Answer;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Question;
use App\Models\QuizResult;
use App\Models\Unit;
use App\Models\User;
use App\Models\UserAnswer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReviewQuizTest extends TestCase
{
    use RefreshDatabase;

    // テスト用のレッスンを作成
    private function createLesson(): Lesson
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

        return Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);
    }

    // テスト用の問題を作成
    private function createQuestion(
        Lesson $lesson,
        int $order = 1
    ): Question {
        return Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'Choose the correct answer.',
            'question_type' => 'multiple_choice',
            'explanation' => 'Test explanation.',
            'order_number' => $order,
        ]);
    }

    // テスト用の回答履歴を作成
    private function createUserAnswer(
        User $user,
        Question $question,
        bool $isCorrect = false
    ): UserAnswer {
        $quizResult = QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $question->lesson_id,
            'status' => 'completed',
            'total_questions' => 1,
            'correct_count' => $isCorrect ? 1 : 0,
            'wrong_count' => $isCorrect ? 0 : 1,
            'score' => $isCorrect ? 100 : 0,
            'xp_earned' => 0,
            'started_at' => now()->subMinute(),
            'completed_at' => now(),
        ]);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => $isCorrect
                ? 'Correct answer'
                : 'Wrong answer',
            'is_correct' => $isCorrect,
        ]);

        $userAnswer = new UserAnswer;

        $userAnswer->user()->associate($user);
        $userAnswer->quizResult()->associate($quizResult);
        $userAnswer->question()->associate($question);
        $userAnswer->answer()->associate($answer);

        $userAnswer->is_correct = $isCorrect;
        $userAnswer->answered_at = now();

        $userAnswer->save();

        return $userAnswer;
    }

    // テスト用のお気に入りを登録
    private function bookmark(
        User $user,
        Question $question
    ): void {
        $user->questionBookmarks()->create([
            'question_id' => $question->id,
        ]);
    }

    // 未認証ユーザーは復習クイズを開始できない
    public function test_guest_cannot_start_review_quiz(): void
    {
        // Arrange
        $lesson = $this->createLesson();

        // Act
        $response = $this->postJson(
            "/api/reviews/lessons/{$lesson->id}/start"
        );

        // Assert
        $response->assertUnauthorized();
    }

    // 復習対象がない場合は開始できない
    public function test_cannot_start_review_without_questions(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'all']
            );

        // Assert
        $response->assertUnprocessable();

        $response->assertJsonPath(
            'message',
            'No questions available for review.'
        );

        $this->assertDatabaseCount('quiz_results', 0);
    }

    // 不正な復習タイプを拒否する
    public function test_review_rejects_invalid_type(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'invalid']
            );

        // Assert
        $response->assertUnprocessable();

        $response->assertJsonValidationErrors([
            'type',
        ]);

        $this->assertDatabaseCount('quiz_results', 0);
    }

    // 復習クイズを正常に開始できる
    public function test_user_can_start_review_quiz(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $this->bookmark($user, $question);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'all']
            );

        // Assert
        $response->assertCreated()
            ->assertJsonPath('quiz_type', 'review')
            ->assertJsonPath('total_questions', 1);

        $quizResultId = $response->json('quiz_result_id');

        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResultId,
            'user_id' => $user->id,
            'lesson_id' => $lesson->id,
            'quiz_type' => 'review',
            'status' => 'in_progress',
            'total_questions' => 1,
        ]);

        $this->assertDatabaseHas('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question->id,
        ]);
    }

    // 間違えた問題だけを出題する
    public function test_review_starts_with_mistakes_only(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);
        $question3 = $this->createQuestion($lesson, 3);

        $this->createUserAnswer($user, $question1, false);
        $this->bookmark($user, $question2);
        $this->createUserAnswer($user, $question3, true);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'mistakes']
            );

        // Assert
        $response->assertCreated()
            ->assertJsonPath('total_questions', 1);

        $quizResultId = $response->json('quiz_result_id');

        $this->assertDatabaseHas('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question1->id,
        ]);

        $this->assertDatabaseMissing('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question2->id,
        ]);

        $this->assertDatabaseMissing('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question3->id,
        ]);
    }

    // お気に入りの問題だけを出題する
    public function test_review_starts_with_bookmarks_only(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $this->createUserAnswer($user, $question1, false);
        $this->bookmark($user, $question2);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        // Assert
        $response->assertCreated()
            ->assertJsonPath('total_questions', 1);

        $quizResultId = $response->json('quiz_result_id');

        $this->assertDatabaseHas('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question2->id,
        ]);

        $this->assertDatabaseMissing('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question1->id,
        ]);
    }

    // 重複する問題を除外する
    public function test_review_start_removes_duplicate_questions(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $this->createUserAnswer($user, $question1, false);
        $this->bookmark($user, $question1);
        $this->bookmark($user, $question2);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'all']
            );

        // Assert
        $response->assertCreated()
            ->assertJsonPath('total_questions', 2);

        $quizResultId = $response->json('quiz_result_id');

        $this->assertDatabaseHas('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question1->id,
        ]);

        $this->assertDatabaseHas('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question2->id,
        ]);

        $this->assertDatabaseCount('quiz_result_questions', 2);
    }

    public function test_review_start_excludes_other_users_questions(): void
    {
        // Arrange
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        // 自分のお気に入り
        $this->bookmark($user, $question1);

        // 他のユーザーの間違いとお気に入り
        $this->createUserAnswer($otherUser, $question2, false);
        $this->bookmark($otherUser, $question2);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'all']
            );

        // Assert
        $response->assertCreated()
            ->assertJsonPath('total_questions', 1);

        $quizResultId = $response->json('quiz_result_id');

        $this->assertDatabaseHas('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question1->id,
        ]);

        $this->assertDatabaseMissing('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question2->id,
        ]);
    }

    // 別のレッスンの問題を除外する
    public function test_review_start_excludes_other_lessons_questions(): void
    {
        // Arrange
        $user = User::factory()->create();

        $lesson1 = $this->createLesson();

        $lesson2 = Lesson::create([
            'unit_id' => $lesson1->unit_id,
            'title' => 'Numbers',
            'order_number' => 2,
        ]);

        $question1 = $this->createQuestion($lesson1);
        $question2 = $this->createQuestion($lesson2);

        $this->bookmark($user, $question1);
        $this->bookmark($user, $question2);
        $this->createUserAnswer($user, $question2, false);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson1->id}/start",
                ['type' => 'all']
            );

        // Assert
        $response->assertCreated()
            ->assertJsonPath('total_questions', 1);

        $quizResultId = $response->json('quiz_result_id');

        $this->assertDatabaseHas('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question1->id,
        ]);

        $this->assertDatabaseMissing('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question2->id,
        ]);
    }

    public function test_review_returns_only_selected_questions(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);
        $question3 = $this->createQuestion($lesson, 3);

        $this->bookmark($user, $question1);
        $this->bookmark($user, $question3);

        // 復習クイズを開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // Act
        $response = $this->getJson(
            "/api/quiz-results/{$quizResultId}/questions"
        );

        // Assert
        $response->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $question1->id)
            ->assertJsonPath('data.1.id', $question3->id);

        $response->assertJsonMissing([
            'id' => $question2->id,
        ]);
    }

    // 正解情報を公開しない
    public function test_review_questions_do_not_expose_correct_answers(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Wrong answer',
            'is_correct' => false,
        ]);

        $this->bookmark($user, $question);

        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // Act
        $response = $this->getJson(
            "/api/quiz-results/{$quizResultId}/questions"
        );

        // Assert
        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonCount(2, 'data.0.answers')
            ->assertJsonMissingPath('data.0.explanation')
            ->assertJsonMissingPath('data.0.correct_answers')
            ->assertJsonMissingPath('data.0.answers.0.is_correct')
            ->assertJsonMissingPath('data.0.answers.1.is_correct');
    }

    // 他人の復習クイズの取得を拒否する
    public function test_user_cannot_get_another_users_review_questions(): void
    {
        // Arrange
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $this->bookmark($user, $question);

        // User Aが復習クイズを開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // Act：User Bとしてアクセス
        $response = $this->actingAs($otherUser, 'sanctum')
            ->getJson(
                "/api/quiz-results/{$quizResultId}/questions"
            );

        // Assert
        $response->assertForbidden();
    }

    public function test_guest_cannot_get_review_questions(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $quizResult = QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson->id,
            'quiz_type' => 'review',
            'status' => 'in_progress',
            'total_questions' => 1,
            'completed_at' => null,
        ]);

        $quizResult->questions()->attach($question->id);

        // Act
        $response = $this->getJson(
            "/api/quiz-results/{$quizResult->id}/questions"
        );

        // Assert
        $response->assertUnauthorized();
    }

    public function test_cannot_get_completed_review_questions(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $quizResult = QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson->id,
            'quiz_type' => 'review',
            'status' => 'completed',
            'total_questions' => 1,
            'correct_count' => 1,
            'wrong_count' => 0,
            'score' => 100,
            'xp_earned' => 0,
            'completed_at' => now(),
        ]);

        $quizResult->questions()->attach($question->id);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->getJson(
                "/api/quiz-results/{$quizResult->id}/questions"
            );

        // Assert
        $response->assertUnprocessable()
            ->assertJsonPath(
                'message',
                'Quiz is not in progress.'
            );
    }

    public function test_review_questions_remain_fixed_after_start(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $this->bookmark($user, $question1);

        // 復習クイズ開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // 問題1のお気に入りを解除
        $user->questionBookmarks()
            ->where('question_id', $question1->id)
            ->delete();

        // 問題2を新しくお気に入り登録
        $this->bookmark($user, $question2);

        // Act
        $response = $this->getJson(
            "/api/quiz-results/{$quizResultId}/questions"
        );

        // Assert
        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $question1->id);

        $this->assertDatabaseHas('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question1->id,
        ]);

        $this->assertDatabaseMissing('quiz_result_questions', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question2->id,
        ]);
    }

    public function test_normal_quiz_returns_all_lesson_questions(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);
        $question3 = $this->createQuestion($lesson, 3);

        // 通常クイズを開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/lessons/{$lesson->id}/quiz/start"
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // Act
        $response = $this->getJson(
            "/api/quiz-results/{$quizResultId}/questions"
        );

        // Assert
        $response->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.id', $question1->id)
            ->assertJsonPath('data.1.id', $question2->id)
            ->assertJsonPath('data.2.id', $question3->id);
    }

    // 復習対象の問題に回答できる
    public function test_user_can_submit_review_answer(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $this->bookmark($user, $question);

        // 復習クイズ開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // Act
        $response = $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question->id,
                'answer_id' => $answer->id,
            ]
        );

        // Assert
        $response->assertCreated()
            ->assertJsonPath('is_correct', true);

        $this->assertDatabaseHas('user_answers', [
            'user_id' => $user->id,
            'quiz_result_id' => $quizResultId,
            'question_id' => $question->id,
            'answer_id' => $answer->id,
            'is_correct' => true,
        ]);
    }

    // 復習対象外の問題への回答を拒否する
    public function test_cannot_answer_unselected_review_question(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $answer = Answer::create([
            'question_id' => $question2->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        // 問題1だけを復習対象にする
        $this->bookmark($user, $question1);

        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // Act：復習対象外の問題に回答する
        $response = $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question2->id,
                'answer_id' => $answer->id,
            ]
        );

        // Assert
        $response->assertNotFound();

        $this->assertDatabaseMissing('user_answers', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question2->id,
        ]);

        $this->assertDatabaseCount('user_answers', 0);
    }

    public function test_review_rejects_answer_from_another_question(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $answer = Answer::create([
            'question_id' => $question2->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $this->bookmark($user, $question1);

        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // Act
        $response = $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question1->id,
                'answer_id' => $answer->id,
            ]
        );

        // Assert
        $response->assertNotFound();

        $this->assertDatabaseCount('user_answers', 0);
    }

    public function test_cannot_submit_duplicate_review_answer(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $this->bookmark($user, $question);

        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        $payload = [
            'question_id' => $question->id,
            'answer_id' => $answer->id,
        ];

        // 1回目の回答
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            $payload
        )->assertCreated();

        // Act：同じ問題に再度回答
        $response = $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            $payload
        );

        // Assert
        $response->assertStatus(409)
            ->assertJsonPath(
                'message',
                'This question has already been answered.'
            );

        $this->assertDatabaseCount('user_answers', 1);
    }

    public function test_cannot_answer_completed_review_quiz(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $quizResult = QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson->id,
            'quiz_type' => 'review',
            'status' => 'completed',
            'total_questions' => 1,
            'correct_count' => 1,
            'wrong_count' => 0,
            'score' => 100,
            'xp_earned' => 0,
            'completed_at' => now(),
        ]);

        $quizResult->questions()->attach($question->id);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/quiz-results/{$quizResult->id}/answers",
                [
                    'question_id' => $question->id,
                    'answer_id' => $answer->id,
                ]
            );

        // Assert
        $response->assertStatus(409);

        $this->assertDatabaseCount('user_answers', 0);
    }

    public function test_user_can_finish_review_quiz(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $this->bookmark($user, $question);

        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // 問題に回答
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question->id,
                'answer_id' => $answer->id,
            ]
        )->assertCreated();

        // Act
        $response = $this->postJson(
            "/api/quiz-results/{$quizResultId}/finish"
        );

        // Assert
        $response->assertOk();

        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResultId,
            'quiz_type' => 'review',
            'status' => 'completed',
            'total_questions' => 1,
            'correct_count' => 1,
            'wrong_count' => 0,
            'score' => 100,
        ]);

        $quizResult = QuizResult::findOrFail($quizResultId);

        $this->assertNotNull($quizResult->completed_at);
    }

    public function test_cannot_finish_partially_answered_review_quiz(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $answer = Answer::create([
            'question_id' => $question1->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $this->bookmark($user, $question1);
        $this->bookmark($user, $question2);

        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // 1問目だけに回答
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question1->id,
                'answer_id' => $answer->id,
            ]
        )->assertCreated();

        // Act
        $response = $this->postJson(
            "/api/quiz-results/{$quizResultId}/finish"
        );

        // Assert
        $response->assertUnprocessable();

        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResultId,
            'status' => 'in_progress',
            'completed_at' => null,
        ]);

        $this->assertDatabaseCount('user_answers', 1);
    }

    public function test_review_calculates_score_without_awarding_xp(): void
    {
        // Arrange
        $user = User::factory()->create([
            'xp' => 50,
            'level' => 1,
        ]);

        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $correctAnswer = Answer::create([
            'question_id' => $question1->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $wrongAnswer = Answer::create([
            'question_id' => $question2->id,
            'answer_text' => 'Wrong answer',
            'is_correct' => false,
        ]);

        $this->bookmark($user, $question1);
        $this->bookmark($user, $question2);

        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // 1問目：正解
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question1->id,
                'answer_id' => $correctAnswer->id,
            ]
        )->assertCreated()
            ->assertJsonPath('is_correct', true);

        // 2問目：不正解
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question2->id,
                'answer_id' => $wrongAnswer->id,
            ]
        )->assertCreated()
            ->assertJsonPath('is_correct', false);

        // Act
        $response = $this->postJson(
            "/api/quiz-results/{$quizResultId}/finish"
        );

        // Assert
        $response->assertOk();

        $this->assertDatabaseHas('quiz_results', [
            'id' => $quizResultId,
            'quiz_type' => 'review',
            'status' => 'completed',
            'total_questions' => 2,
            'correct_count' => 1,
            'wrong_count' => 1,
            'score' => 50,
            'xp_earned' => 0,
            'xp_awarded_at' => null,
        ]);

        // ユーザーのXPとレベルが変化していない
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'xp' => 50,
            'level' => 1,
        ]);
    }

    // 25. 復習クイズをProgress集計から除外する
    public function test_progress_excludes_completed_review_quizzes(): void
    {
        // Arrange
        $user = User::factory()->create([
            'xp' => 20,
            'level' => 1,
        ]);

        $lesson1 = $this->createLesson();

        $lesson2 = Lesson::create([
            'unit_id' => $lesson1->unit_id,
            'title' => 'Numbers',
            'order_number' => 2,
        ]);

        // 現在日時を固定
        $this->travelTo(
            now('UTC')->setDate(2026, 12, 8)->setTime(12, 0)
        );

        // 通常クイズの完了履歴
        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson1->id,
            'quiz_type' => 'normal',
            'status' => 'completed',
            'score' => 80,
            'xp_earned' => 20,
            'started_at' => now()->subMinutes(2),
            'completed_at' => now()->subMinute(),
        ]);

        // 復習クイズの完了履歴
        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson2->id,
            'quiz_type' => 'review',
            'status' => 'completed',
            'score' => 100,
            'xp_earned' => 0,
            'started_at' => now()->subDay()->subMinute(),
            'completed_at' => now()->subDay(),
        ]);

        // Act
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress?timezone=UTC');

        // Assert
        $response->assertOk()
            ->assertJsonPath('total_xp', 20)
            ->assertJsonPath('level', 1)
            ->assertJsonPath('completed_lessons', 1)
            ->assertJsonPath('average_score', 80)
            ->assertJsonPath('course_progress.0.total_lessons', 2)
            ->assertJsonPath('course_progress.0.completed_lessons', 1)
            ->assertJsonPath('course_progress.0.progress_percentage', 50)
            ->assertJsonPath('study_streak', 1)
            ->assertJsonCount(7, 'learning_activity')
            ->assertJsonPath(
                'learning_activity.5.completed_quizzes',
                0
            )
            ->assertJsonPath(
                'learning_activity.6.completed_quizzes',
                1
            )
            ->assertJsonPath(
                'learning_activity.6.xp_earned',
                20
            );

        $this->travelBack();
    }

    // 26. 復習クイズ完了後も通常クイズでXPを獲得できる
    public function test_normal_quiz_can_award_xp_after_review(): void
    {
        // Arrange
        $user = User::factory()->create([
            'xp' => 0,
            'level' => 1,
        ]);

        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $this->bookmark($user, $question);

        // 復習クイズを開始
        $reviewStart = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson->id}/start",
                ['type' => 'bookmarks']
            );

        $reviewStart->assertCreated();

        $reviewId = $reviewStart->json('quiz_result_id');

        // 復習クイズに回答
        $this->postJson(
            "/api/quiz-results/{$reviewId}/answers",
            [
                'question_id' => $question->id,
                'answer_id' => $answer->id,
            ]
        )->assertCreated();

        // 復習クイズを終了
        $this->postJson(
            "/api/quiz-results/{$reviewId}/finish"
        )->assertOk();

        // 復習ではXPを獲得しない
        $this->assertDatabaseHas('quiz_results', [
            'id' => $reviewId,
            'quiz_type' => 'review',
            'status' => 'completed',
            'xp_earned' => 0,
            'xp_awarded_at' => null,
        ]);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'xp' => 0,
        ]);

        // 通常クイズを開始
        $normalStart = $this->postJson(
            "/api/lessons/{$lesson->id}/quiz/start"
        );

        $normalStart->assertCreated();

        $normalId = $normalStart->json('quiz_result_id');

        // 通常クイズに回答
        $this->postJson(
            "/api/quiz-results/{$normalId}/answers",
            [
                'question_id' => $question->id,
                'answer_id' => $answer->id,
            ]
        )->assertCreated();

        // Act：通常クイズを終了
        $response = $this->postJson(
            "/api/quiz-results/{$normalId}/finish"
        );

        // Assert
        $response->assertOk();

        $normalQuiz = QuizResult::findOrFail($normalId);

        $this->assertSame('normal', $normalQuiz->quiz_type);
        $this->assertSame('completed', $normalQuiz->status);
        $this->assertGreaterThan(0, $normalQuiz->xp_earned);
        $this->assertNotNull($normalQuiz->xp_awarded_at);

        $user->refresh();

        $this->assertSame(
            $normalQuiz->xp_earned,
            (int) $user->xp
        );
    }

    // 27. 復習クイズ終了後は次のレッスンへ進まない
    public function test_review_result_has_no_next_lesson(): void
    {
        // Arrange
        $user = User::factory()->create();

        $lesson1 = $this->createLesson();

        $lesson2 = Lesson::create([
            'unit_id' => $lesson1->unit_id,
            'title' => 'Numbers',
            'order_number' => 2,
        ]);

        $question = $this->createQuestion($lesson1);

        $answer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        $this->bookmark($user, $question);

        // 復習クイズ開始
        $startResponse = $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/reviews/lessons/{$lesson1->id}/start",
                ['type' => 'bookmarks']
            );

        $startResponse->assertCreated();

        $quizResultId = $startResponse->json('quiz_result_id');

        // 回答
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question->id,
                'answer_id' => $answer->id,
            ]
        )->assertCreated();

        // 終了
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/finish"
        )->assertOk();

        // Act：復習結果を取得
        $response = $this->getJson(
            "/api/quiz-results/{$quizResultId}"
        );

        // Assert
        $response->assertOk()
            ->assertJsonPath(
                'quiz_result.id',
                $quizResultId
            )
            ->assertJsonPath(
                'quiz_result.quiz_type',
                'review'
            )
            ->assertJsonPath(
                'quiz_result.status',
                'completed'
            )
            ->assertJsonPath(
                'quiz_result.score',
                100
            )
            ->assertJsonPath(
                'navigation.course_id',
                $lesson1->unit->course->id
            )
            ->assertJsonStructure([
                'navigation' => [
                    'course_id',
                    'next_lesson_id',
                ],
            ])
            ->assertJsonPath(
                'navigation.next_lesson_id',
                null
            );

        // 次のレッスン自体は存在している
        $this->assertDatabaseHas('lessons', [
            'id' => $lesson2->id,
            'unit_id' => $lesson1->unit_id,
            'order_number' => 2,
        ]);
    }

    // 28. 復習で正解した問題を間違い一覧から除外する
    public function test_corrected_review_question_is_removed_from_mistakes(): void
    {
        // Arrange
        $user = User::factory()->create();
        $lesson = $this->createLesson();
        $question = $this->createQuestion($lesson);

        // 過去の間違った回答を作成
        $wrongUserAnswer = $this->createUserAnswer(
            $user,
            $question,
            false
        );

        // 過去の回答日時を明確にする
        $wrongUserAnswer->answered_at = now()->subDay();
        $wrongUserAnswer->save();

        $correctAnswer = Answer::create([
            'question_id' => $question->id,
            'answer_text' => 'Correct answer',
            'is_correct' => true,
        ]);

        // お気に入りにも登録
        $this->bookmark($user, $question);

        // 復習前は間違い一覧に存在する
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath(
                'summary.mistakes_count',
                1
            )
            ->assertJsonPath(
                'summary.bookmarks_count',
                1
            );

        // 間違えた問題の復習を開始
        $startResponse = $this->postJson(
            "/api/reviews/lessons/{$lesson->id}/start",
            ['type' => 'mistakes']
        );

        $startResponse->assertCreated()
            ->assertJsonPath('total_questions', 1);

        $quizResultId = $startResponse->json('quiz_result_id');

        // 復習で正解する
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/answers",
            [
                'question_id' => $question->id,
                'answer_id' => $correctAnswer->id,
            ]
        )->assertCreated()
            ->assertJsonPath('is_correct', true);

        // 復習クイズを終了
        $this->postJson(
            "/api/quiz-results/{$quizResultId}/finish"
        )->assertOk();

        // Act
        $response = $this->getJson('/api/reviews/lessons');

        // Assert
        $response->assertOk()
            ->assertJsonPath('summary.mistakes_count', 0)
            ->assertJsonPath('summary.bookmarks_count', 1)
            ->assertJsonPath('summary.total_questions', 1)
            ->assertJsonPath('lessons.0.mistakes_count', 0)
            ->assertJsonPath(
                'lessons.0.mistake_question_ids',
                []
            )
            ->assertJsonPath(
                'lessons.0.bookmark_question_ids',
                [$question->id]
            );

        // 過去の回答履歴は削除されていない
        $this->assertDatabaseHas('user_answers', [
            'id' => $wrongUserAnswer->id,
            'is_correct' => false,
        ]);

        // 復習で正解した履歴も保存されている
        $this->assertDatabaseHas('user_answers', [
            'quiz_result_id' => $quizResultId,
            'question_id' => $question->id,
            'is_correct' => true,
        ]);
    }
}
