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

class ReviewLessonTest extends TestCase
{
    use RefreshDatabase;

    private function createLesson(
        string $title = 'Greetings'
    ): Lesson {
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Introduction',
            'order_number' => 1,
        ]);

        return Lesson::create([
            'unit_id' => $unit->id,
            'title' => $title,
            'order_number' => 1,
        ]);
    }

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

    private function createUserAnswer(
        User $user,
        Question $question,
        bool $isCorrect = false,
        string $status = 'completed'
    ): UserAnswer {
        $quizResult = QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $question->lesson_id,
            'status' => $status,
            'total_questions' => 1,
            'correct_count' => $isCorrect ? 1 : 0,
            'wrong_count' => $isCorrect ? 0 : 1,
            'score' => $isCorrect ? 100 : 0,
            'xp_earned' => 0,
            'started_at' => now()->subMinute(),
            'completed_at' => $status === 'completed'
                ? now()
                : null,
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

    private function bookmark(
        User $user,
        Question $question
    ): void {
        $user->questionBookmarks()->create([
            'question_id' => $question->id,
        ]);
    }

    // 1. 未ログインユーザー
    public function test_guest_cannot_access_review_lessons(): void
    {
        $this->getJson('/api/reviews/lessons')
            ->assertUnauthorized();
    }

    // 2. 復習対象が存在しない
    public function test_review_lessons_returns_empty_data(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath('summary.total_questions', 0)
            ->assertJsonPath('summary.mistakes_count', 0)
            ->assertJsonPath('summary.bookmarks_count', 0)
            ->assertJsonPath('lessons', []);
    }

    // 3. Mistakesの集計
    public function test_review_lessons_counts_mistakes(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question = $this->createQuestion($lesson);

        $this->createUserAnswer($user, $question);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath('summary.total_questions', 1)
            ->assertJsonPath('summary.mistakes_count', 1)
            ->assertJsonPath('summary.bookmarks_count', 0)
            ->assertJsonPath('lessons.0.mistakes_count', 1)
            ->assertJsonPath(
                'lessons.0.mistake_question_ids',
                [$question->id]
            );
    }

    // 4. Bookmarksの集計
    public function test_review_lessons_counts_bookmarks(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question = $this->createQuestion($lesson);

        $this->bookmark($user, $question);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath('summary.total_questions', 1)
            ->assertJsonPath('summary.mistakes_count', 0)
            ->assertJsonPath('summary.bookmarks_count', 1)
            ->assertJsonPath('lessons.0.bookmarks_count', 1)
            ->assertJsonPath(
                'lessons.0.bookmark_question_ids',
                [$question->id]
            );
    }

    // 5. MistakesとBookmarksの統合
    public function test_review_lessons_combines_both_types(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $this->createUserAnswer($user, $question1);
        $this->bookmark($user, $question2);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath('summary.total_questions', 2)
            ->assertJsonPath('summary.mistakes_count', 1)
            ->assertJsonPath('summary.bookmarks_count', 1)
            ->assertJsonPath(
                'lessons.0.question_ids',
                [$question1->id, $question2->id]
            );
    }

    // 6. 重複する問題の除外
    public function test_review_lessons_removes_duplicates(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question = $this->createQuestion($lesson);

        $this->createUserAnswer($user, $question);
        $this->bookmark($user, $question);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath('summary.total_questions', 1)
            ->assertJsonPath('summary.mistakes_count', 1)
            ->assertJsonPath('summary.bookmarks_count', 1)
            ->assertJsonPath('lessons.0.total_questions', 1)
            ->assertJsonPath(
                'lessons.0.question_ids',
                [$question->id]
            );
    }

    // 7. 複数レッスンへの分類
    public function test_review_questions_are_grouped_by_lesson(): void
    {
        $user = User::factory()->create();

        $lesson1 = $this->createLesson('Greetings');
        $lesson2 = $this->createLesson('Numbers');

        $question1 = $this->createQuestion($lesson1);
        $question2 = $this->createQuestion($lesson2);

        $this->createUserAnswer($user, $question1);
        $this->bookmark($user, $question2);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonCount(2, 'lessons')
            ->assertJsonPath('summary.total_questions', 2)
            ->assertJsonPath(
                'lessons.0.lesson_id',
                $lesson1->id
            )
            ->assertJsonPath(
                'lessons.1.lesson_id',
                $lesson2->id
            );
    }

    // 8. レッスン名・コース情報
    public function test_review_lessons_includes_course_information(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson('Greetings');

        $question = $this->createQuestion($lesson);

        $this->bookmark($user, $question);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath(
                'lessons.0.lesson_id',
                $lesson->id
            )
            ->assertJsonPath(
                'lessons.0.lesson_title',
                'Greetings'
            )
            ->assertJsonPath(
                'lessons.0.course_id',
                $lesson->unit->course->id
            )
            ->assertJsonPath(
                'lessons.0.course_title',
                'Daily English'
            );
    }

    // 9. 他ユーザーのデータを除外
    public function test_review_lessons_excludes_other_users_data(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $lesson = $this->createLesson();

        $question1 = $this->createQuestion($lesson, 1);
        $question2 = $this->createQuestion($lesson, 2);

        $this->bookmark($user, $question1);

        $this->createUserAnswer($otherUser, $question2);
        $this->bookmark($otherUser, $question2);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath('summary.total_questions', 1)
            ->assertJsonPath('summary.mistakes_count', 0)
            ->assertJsonPath('summary.bookmarks_count', 1)
            ->assertJsonPath(
                'lessons.0.question_ids',
                [$question1->id]
            );
    }

    // 10. 正解し直した問題の除外
    public function test_review_lessons_excludes_corrected_questions(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question = $this->createQuestion($lesson);

        $this->createUserAnswer($user, $question, false);
        $this->createUserAnswer($user, $question, true);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath('summary.total_questions', 0)
            ->assertJsonPath('summary.mistakes_count', 0)
            ->assertJsonPath('lessons', []);
    }

    // 11. 未完了クイズの除外
    public function test_review_lessons_excludes_in_progress_quizzes(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question = $this->createQuestion($lesson);

        $this->createUserAnswer(
            $user,
            $question,
            false,
            'in_progress'
        );

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonPath('summary.total_questions', 0)
            ->assertJsonPath('lessons', []);
    }

    // 12. 不要な正解情報を公開しない
    public function test_review_lessons_does_not_expose_answers(): void
    {
        $user = User::factory()->create();
        $lesson = $this->createLesson();

        $question = $this->createQuestion($lesson);

        $this->createUserAnswer($user, $question);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reviews/lessons')
            ->assertOk()
            ->assertJsonCount(1, 'lessons')
            ->assertJsonMissingPath('lessons.0.answers')
            ->assertJsonMissingPath('lessons.0.correct_answers')
            ->assertJsonMissingPath('lessons.0.explanation')
            ->assertJsonMissingPath('lessons.0.questions');
    }
}
