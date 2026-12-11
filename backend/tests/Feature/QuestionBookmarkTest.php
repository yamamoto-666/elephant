<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\Question;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuestionBookmarkTest extends TestCase
{
    use RefreshDatabase;

    private function createQuestion(): Question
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
            'title' => 'Hello',
            'order_number' => 1,
        ]);

        return Question::create([
            'lesson_id' => $lesson->id,
            'question_text' => 'What is the correct greeting?',
            'question_type' => 'multiple_choice',
            'explanation' => 'Hello is a greeting.',
            'order_number' => 1,
        ]);
    }

    // 1. 未ログインで一覧取得
    public function test_guest_cannot_get_bookmarks(): void
    {
        $this->getJson('/api/bookmarks/questions')
            ->assertUnauthorized();
    }

    // 2. 未ログインで登録
    public function test_guest_cannot_create_bookmark(): void
    {
        $question = $this->createQuestion();

        $this->postJson(
            "/api/questions/{$question->id}/bookmark"
        )->assertUnauthorized();
    }

    // 3. 未ログインで解除
    public function test_guest_cannot_delete_bookmark(): void
    {
        $question = $this->createQuestion();

        $this->deleteJson(
            "/api/questions/{$question->id}/bookmark"
        )->assertUnauthorized();
    }

    // 4. ブックマークがない場合
    public function test_bookmarks_returns_empty_array(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/bookmarks/questions')
            ->assertOk()
            ->assertJsonPath('bookmarks', []);
    }

    // 5. ブックマークの登録
    public function test_user_can_bookmark_question(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/questions/{$question->id}/bookmark"
            )
            ->assertCreated()
            ->assertJsonPath('is_bookmarked', true)
            ->assertJsonPath(
                'bookmark.question_id',
                $question->id
            );

        $this->assertDatabaseHas('question_bookmarks', [
            'user_id' => $user->id,
            'question_id' => $question->id,
        ]);
    }

    // 6. 重複登録の防止
    public function test_bookmark_cannot_be_duplicated(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->actingAs($user, 'sanctum');

        $this->postJson(
            "/api/questions/{$question->id}/bookmark"
        )->assertCreated();

        $this->postJson(
            "/api/questions/{$question->id}/bookmark"
        )
            ->assertOk()
            ->assertJsonPath('is_bookmarked', true);

        $this->assertDatabaseCount(
            'question_bookmarks',
            1
        );
    }

    // 7. ブックマーク一覧取得
    public function test_user_can_get_bookmarked_questions(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $user->questionBookmarks()->create([
            'question_id' => $question->id,
        ]);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/bookmarks/questions')
            ->assertOk()
            ->assertJsonCount(1, 'bookmarks')
            ->assertJsonPath(
                'bookmarks.0.question_id',
                $question->id
            )
            ->assertJsonPath(
                'bookmarks.0.question.lesson.id',
                $question->lesson_id
            );
    }

    // 8. 他ユーザーのブックマークを除外
    public function test_bookmarks_excludes_other_users_data(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $question = $this->createQuestion();

        $ownBookmark = $user->questionBookmarks()->create([
            'question_id' => $question->id,
        ]);

        $otherUser->questionBookmarks()->create([
            'question_id' => $question->id,
        ]);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/bookmarks/questions')
            ->assertOk()
            ->assertJsonCount(1, 'bookmarks')
            ->assertJsonPath(
                'bookmarks.0.id',
                $ownBookmark->id
            )
            ->assertJsonPath(
                'bookmarks.0.user_id',
                $user->id
            );
    }

    // 9. ブックマークの解除
    public function test_user_can_remove_bookmark(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $user->questionBookmarks()->create([
            'question_id' => $question->id,
        ]);

        $this->actingAs($user, 'sanctum')
            ->deleteJson(
                "/api/questions/{$question->id}/bookmark"
            )
            ->assertOk()
            ->assertJsonPath('is_bookmarked', false);

        $this->assertDatabaseMissing('question_bookmarks', [
            'user_id' => $user->id,
            'question_id' => $question->id,
        ]);
    }

    // 10. 未登録の問題を解除
    public function test_removing_nonexistent_bookmark_is_successful(): void
    {
        $user = User::factory()->create();
        $question = $this->createQuestion();

        $this->actingAs($user, 'sanctum')
            ->deleteJson(
                "/api/questions/{$question->id}/bookmark"
            )
            ->assertOk()
            ->assertJsonPath('is_bookmarked', false);

        $this->assertDatabaseCount(
            'question_bookmarks',
            0
        );
    }

    // 11. 他ユーザーのブックマークを削除しない
    public function test_user_cannot_remove_other_users_bookmark(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $question = $this->createQuestion();

        $otherUser->questionBookmarks()->create([
            'question_id' => $question->id,
        ]);

        $this->actingAs($user, 'sanctum')
            ->deleteJson(
                "/api/questions/{$question->id}/bookmark"
            )
            ->assertOk();

        $this->assertDatabaseHas('question_bookmarks', [
            'user_id' => $otherUser->id,
            'question_id' => $question->id,
        ]);

        $this->assertDatabaseCount(
            'question_bookmarks',
            1
        );
    }

    // 12. 存在しない問題の登録
    public function test_cannot_bookmark_nonexistent_question(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/questions/999999/bookmark')
            ->assertNotFound();
    }

    // 13. 存在しない問題の解除
    public function test_cannot_remove_bookmark_for_nonexistent_question(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/questions/999999/bookmark')
            ->assertNotFound();
    }

    // 14. 不正なuser_idを無視する
    public function test_bookmark_ignores_requested_user_id(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $question = $this->createQuestion();

        $this->actingAs($user, 'sanctum')
            ->postJson(
                "/api/questions/{$question->id}/bookmark",
                [
                    'user_id' => $otherUser->id,
                ]
            )
            ->assertCreated()
            ->assertJsonPath(
                'bookmark.user_id',
                $user->id
            );

        $this->assertDatabaseHas('question_bookmarks', [
            'user_id' => $user->id,
            'question_id' => $question->id,
        ]);

        $this->assertDatabaseMissing('question_bookmarks', [
            'user_id' => $otherUser->id,
            'question_id' => $question->id,
        ]);
    }
}
