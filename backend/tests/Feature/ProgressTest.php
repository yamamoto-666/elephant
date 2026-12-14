<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\WithFaker;
use App\Models\User;
use App\Models\Course;
use App\Models\Unit;
use App\Models\Lesson;
use Tests\TestCase;
use App\Models\QuizResult;

class ProgressTest extends TestCase
{
    use RefreshDatabase;
    /**
     * A basic feature test example.
     */
    public function test_guest_cannot_access_progress(): void
    {
        $response = $this->getJson('/api/progress');

        $response->assertStatus(401);
    }

    public function test_authenticated_user_can_get_progress(): void
    {
        $user = User::factory()->create([
            'xp' => 20,
            'level' => 1,
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        $response->assertOk();

        $response->assertJsonPath('total_xp', 20);
        $response->assertJsonPath('level', 1);
        $response->assertJsonPath('completed_lessons', 0);
        $response->assertJsonPath('average_score', 0);

        // 新規ユーザーの連続学習日数は0
        $response->assertJsonPath('study_streak', 0);
    }

    public function test_progress_counts_unique_completed_lessons(): void
    {
        $user = User::factory()->create([
            'xp' => 20,
            'level' => 1,
        ]);

        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);

        $lesson1 = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        $lesson2 = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 2,
        ]);

        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson1->id,
            'status' => 'completed',
            'score' => 100,
        ]);

        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson1->id,
            'status' => 'completed',
            'score' => 80,
        ]);

        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson2->id,
            'status' => 'completed',
            'score' => 60,
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        $response->assertOk();

        $response->assertJsonPath('completed_lessons', 2);
        $response->assertJsonPath('average_score', 80);
        $response->assertJsonPath('total_xp', 20);
    }

    public function test_progress_excludes_other_users_quiz_results(): void
    {
        // 2人のユーザーを作成
        $userA = User::factory()->create(['xp' => 20]);
        $userB = User::factory()->create(['xp' => 50]);

        // コース
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        // ユニット
        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        // 2つのレッスン
        $lesson1 = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);

        $lesson2 = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Introduction',
            'order_number' => 2,
        ]);

        // User Aの履歴
        QuizResult::factory()->create([
            'user_id' => $userA->id,
            'lesson_id' => $lesson1->id,
            'status' => 'completed',
            'score' => 100,
        ]);

        // User Bの履歴
        QuizResult::factory()->create([
            'user_id' => $userB->id,
            'lesson_id' => $lesson2->id,
            'status' => 'completed',
            'score' => 60,
        ]);

        // User Aとしてアクセス
        $response = $this->actingAs($userA, 'sanctum')
            ->getJson('/api/progress');

        $response->assertOk();
        $response->assertJsonPath('total_xp', 20);
        $response->assertJsonPath('completed_lessons', 1);
        $response->assertJsonPath('average_score', 100);
    }

    public function test_progress_excludes_in_progress_quizzes(): void
    {
        // ① テスト用ユーザー
        $user = User::factory()->create([
            'xp' => 10,
            'level' => 1,
        ]);

        // ② コース・ユニットを作成
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        // ③ 2つのレッスンを作成
        $lesson1 = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Lesson 1',
            'order_number' => 1,
        ]);

        $lesson2 = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Lesson 2',
            'order_number' => 2,
        ]);

        // ④ 完了済みクイズ
        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson1->id,
            'status' => 'completed',
            'score' => 100,
        ]);

        // ⑤ 進行中クイズ
        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson2->id,
            'status' => 'in_progress',
            'score' => 0,
        ]);

        // ⑥ 学習進捗APIを呼び出す
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // ⑦ 正しい集計結果を検証
        $response->assertOk();
        $response->assertJsonPath('completed_lessons', 1);
        $response->assertJsonPath('average_score', 100);
        $response->assertJsonPath('total_xp', 10);
    }

    public function test_progress_returns_course_progress(): void
    {
        // Arrange：2人のユーザーを作成
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        // コースを作成
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        // Unitを作成
        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        // 4つのレッスンを作成
        $lessons = [];

        foreach (range(1, 4) as $number) {
            $lessons[$number] = Lesson::create([
                'unit_id' => $unit->id,
                'title' => "Lesson {$number}",
                'order_number' => $number,
            ]);
        }

        // Lesson 1：本人が2回完了
        QuizResult::factory()->count(2)->create([
            'user_id' => $user->id,
            'lesson_id' => $lessons[1]->id,
            'status' => 'completed',
            'score' => 100,
        ]);

        // Lesson 2：本人が1回完了
        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lessons[2]->id,
            'status' => 'completed',
            'score' => 80,
        ]);

        // Lesson 3：他のユーザーが完了
        QuizResult::factory()->create([
            'user_id' => $otherUser->id,
            'lesson_id' => $lessons[3]->id,
            'status' => 'completed',
            'score' => 100,
        ]);

        // Lesson 4：本人が学習中
        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lessons[4]->id,
            'status' => 'in_progress',
            'score' => 0,
        ]);

        // Act：Progress APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonCount(
            1,
            'course_progress'
        );

        $response->assertJsonPath(
            'course_progress.0.course_id',
            $course->id
        );

        $response->assertJsonPath(
            'course_progress.0.title',
            'Daily English'
        );

        $response->assertJsonPath(
            'course_progress.0.total_lessons',
            4
        );

        $response->assertJsonPath(
            'course_progress.0.completed_lessons',
            2
        );

        $response->assertJsonPath(
            'course_progress.0.progress_percentage',
            50
        );
    }

    public function test_progress_returns_zero_for_course_without_lessons(): void
    {
        // Arrange：ユーザーを作成
        $user = User::factory()->create();

        // レッスンが存在しないコースを作成
        $course = Course::create([
            'title' => 'Business English',
            'difficulty' => 'beginner',
        ]);

        // Act：Progress APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonCount(
            1,
            'course_progress'
        );

        $response->assertJsonPath(
            'course_progress.0.course_id',
            $course->id
        );

        $response->assertJsonPath(
            'course_progress.0.total_lessons',
            0
        );

        $response->assertJsonPath(
            'course_progress.0.completed_lessons',
            0
        );

        $response->assertJsonPath(
            'course_progress.0.progress_percentage',
            0
        );
    }

    public function test_progress_calculates_each_course_independently(): void
    {
        // Arrange：ユーザーを作成
        $user = User::factory()->create();

        // コースごとのテストデータ
        $courseDefinitions = [
            [
                'title' => 'Daily English',
                'total' => 2,
                'completed' => 1,
                'percentage' => 50,
            ],
            [
                'title' => 'English Grammar',
                'total' => 3,
                'completed' => 3,
                'percentage' => 100,
            ],
            [
                'title' => 'Business English',
                'total' => 2,
                'completed' => 0,
                'percentage' => 0,
            ],
        ];

        $courses = [];

        foreach ($courseDefinitions as $definition) {

            // コースを作成
            $course = Course::create([
                'title' => $definition['title'],
                'difficulty' => 'beginner',
            ]);

            $courses[] = $course;

            // Unitを作成
            $unit = Unit::create([
                'course_id' => $course->id,
                'title' => 'Unit 1',
                'order_number' => 1,
            ]);

            // レッスンを作成
            for ($i = 1; $i <= $definition['total']; $i++) {

                $lesson = Lesson::create([
                    'unit_id' => $unit->id,
                    'title' => "Lesson {$i}",
                    'order_number' => $i,
                ]);

                // 指定された件数だけ完了済みにする
                if ($i <= $definition['completed']) {
                    QuizResult::factory()->create([
                        'user_id' => $user->id,
                        'lesson_id' => $lesson->id,
                        'status' => 'completed',
                        'score' => 100,
                    ]);
                }
            }
        }

        // Act：Progress APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonCount(3, 'course_progress');

        $response->assertJsonPath('completed_lessons', 4);

        // コースごとの集計結果を検証
        foreach ($courseDefinitions as $index => $definition) {

            $response->assertJsonPath(
                "course_progress.{$index}.course_id",
                $courses[$index]->id
            );

            $response->assertJsonPath(
                "course_progress.{$index}.title",
                $definition['title']
            );

            $response->assertJsonPath(
                "course_progress.{$index}.total_lessons",
                $definition['total']
            );

            $response->assertJsonPath(
                "course_progress.{$index}.completed_lessons",
                $definition['completed']
            );

            $response->assertJsonPath(
                "course_progress.{$index}.progress_percentage",
                $definition['percentage']
            );
        }
    }

    public function test_progress_returns_learning_activity_for_last_seven_days(): void
    {
        // Arrange：現在日時を固定する
        $this->travelTo(
            now('UTC')->setDate(2026, 11, 30)->setTime(18, 0)
        );

        // ユーザーを作成
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        // コースを作成
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        // Unitを作成
        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        // Lessonを作成
        $lesson = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);

        // テスト用の学習履歴
        $quizRecords = [
            ['2026-11-23 23:59:59', 30, $user->id, 'completed'],
            ['2026-11-24 00:00:00', 20, $user->id, 'completed'],
            ['2026-11-26 09:00:00', 20, $user->id, 'completed'],
            ['2026-11-26 15:00:00', 30, $user->id, 'completed'],
            ['2026-11-27 10:00:00', 40, $otherUser->id, 'completed'],
            [null, 0, $user->id, 'in_progress'],
            ['2026-11-29 10:00:00', 0, $user->id, 'completed'],
            ['2026-11-30 12:00:00', 10, $user->id, 'completed'],
            ['2026-12-01 00:00:00', 30, $user->id, 'completed'],
        ];

        // 学習履歴を作成
        foreach ($quizRecords as $record) {
            QuizResult::factory()->create([
                'user_id' => $record[2],
                'lesson_id' => $lesson->id,
                'status' => $record[3],
                'completed_at' => $record[0],
                'xp_earned' => $record[1],
            ]);
        }

        // Act：Progress APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonCount(
            7,
            'learning_activity'
        );

        // 期待する7日間の集計結果
        $expectedActivity = [
            [
                'date' => '2026-11-24',
                'completed_quizzes' => 1,
                'xp_earned' => 20,
            ],
            [
                'date' => '2026-11-25',
                'completed_quizzes' => 0,
                'xp_earned' => 0,
            ],
            [
                'date' => '2026-11-26',
                'completed_quizzes' => 2,
                'xp_earned' => 50,
            ],
            [
                'date' => '2026-11-27',
                'completed_quizzes' => 0,
                'xp_earned' => 0,
            ],
            [
                'date' => '2026-11-28',
                'completed_quizzes' => 0,
                'xp_earned' => 0,
            ],
            [
                'date' => '2026-11-29',
                'completed_quizzes' => 1,
                'xp_earned' => 0,
            ],
            [
                'date' => '2026-11-30',
                'completed_quizzes' => 1,
                'xp_earned' => 10,
            ],
        ];

        // 7日分の集計結果を検証
        $response->assertJsonPath(
            'learning_activity',
            $expectedActivity
        );

        // 現在日時の固定を解除
        $this->travelBack();
    }

    public function test_progress_calculates_current_study_streak(): void
    {
        // Arrange：現在日時を固定
        $this->travelTo(
            now('UTC')->setDate(2026, 11, 30)->setTime(18, 0)
        );

        // ユーザーを作成
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        // コースを作成
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        // Unitを作成
        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        // Lessonを作成
        $lesson = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);

        // テスト用の学習履歴
        $quizRecords = [
            ['2026-11-26 10:00:00', 20, $user->id],
            ['2026-11-27 10:00:00', 20, $otherUser->id],
            ['2026-11-28 10:00:00', 10, $user->id],
            ['2026-11-29 09:00:00', 20, $user->id],
            ['2026-11-29 15:00:00', 0, $user->id],
            ['2026-11-30 12:00:00', 0, $user->id],
        ];

        // 学習履歴を作成
        foreach ($quizRecords as $record) {
            QuizResult::factory()->create([
                'user_id' => $record[2],
                'lesson_id' => $lesson->id,
                'status' => 'completed',
                'completed_at' => $record[0],
                'xp_earned' => $record[1],
            ]);
        }

        // Act：Progress APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonPath(
            'study_streak',
            3
        );

        // 現在日時の固定を解除
        $this->travelBack();
    }

    public function test_progress_preserves_streak_when_user_has_not_studied_today(): void
    {
        // Arrange：現在日時を固定
        $this->travelTo(
            now('UTC')->setDate(2026, 11, 30)->setTime(18, 0)
        );

        // ユーザーを作成
        $user = User::factory()->create();

        // コースを作成
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        // Unitを作成
        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        // Lessonを作成
        $lesson = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);

        // 昨日までの3日間の学習履歴
        $studyDates = [
            '2026-11-27 10:00:00',
            '2026-11-28 10:00:00',
            '2026-11-29 10:00:00',
        ];

        foreach ($studyDates as $studyDate) {
            QuizResult::factory()->create([
                'user_id' => $user->id,
                'lesson_id' => $lesson->id,
                'status' => 'completed',
                'completed_at' => $studyDate,
                'xp_earned' => 10,
            ]);
        }

        // Act：Progress APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // Assert：レスポンスを検証
        $response->assertOk();

        $response->assertJsonPath(
            'study_streak',
            3
        );

        // 現在日時の固定を解除
        $this->travelBack();
    }

    public function test_progress_supports_streaks_longer_than_seven_days(): void
    {
        // Arrange：現在日時を固定
        $this->travelTo(
            now('UTC')->setDate(2026, 11, 30)->setTime(18, 0)
        );

        // ユーザーを作成
        $user = User::factory()->create();

        // コースを作成
        $course = Course::create([
            'title' => 'Daily English',
            'difficulty' => 'beginner',
        ]);

        // Unitを作成
        $unit = Unit::create([
            'course_id' => $course->id,
            'title' => 'Greetings',
            'order_number' => 1,
        ]);

        // Lessonを作成
        $lesson = Lesson::create([
            'unit_id' => $unit->id,
            'title' => 'Hello',
            'order_number' => 1,
        ]);

        // 10日間連続の学習履歴を作成
        for ($i = 0; $i < 10; $i++) {
            QuizResult::factory()->create([
                'user_id' => $user->id,
                'lesson_id' => $lesson->id,
                'status' => 'completed',
                'completed_at' => now('UTC')->subDays($i),
                'xp_earned' => 0,
            ]);
        }

        // Act：Progress APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // Assert：レスポンスを検証
        $response->assertOk();

        // Study Streakは10日間
        $response->assertJsonPath(
            'study_streak',
            10
        );

        // Learning Activityは7日間
        $response->assertJsonCount(
            7,
            'learning_activity'
        );

        // 同じレッスンなので完了レッスン数は1
        $response->assertJsonPath(
            'completed_lessons',
            1
        );

        // 現在日時の固定を解除
        $this->travelBack();
    }

    public function test_progress_resets_streak_when_user_misses_a_day(): void
    {
        // Arrange：現在日時を固定
        $this->travelTo(
            now('UTC')->setDate(2026, 11, 30)->setTime(18, 0)
        );

        $user = User::factory()->create();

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

        // 過去3日間の連続学習履歴
        $studyDates = [
            '2026-11-26 10:00:00',
            '2026-11-27 10:00:00',
            '2026-11-28 10:00:00',
        ];

        foreach ($studyDates as $studyDate) {
            QuizResult::factory()->create([
                'user_id' => $user->id,
                'lesson_id' => $lesson->id,
                'status' => 'completed',
                'completed_at' => $studyDate,
                'xp_earned' => 10,
            ]);
        }

        // 昨日は学習を開始したが完了していない
        QuizResult::factory()->create([
            'user_id' => $user->id,
            'lesson_id' => $lesson->id,
            'status' => 'in_progress',
            'started_at' => '2026-11-29 10:00:00',
            'completed_at' => null,
            'xp_earned' => 0,
        ]);

        // Act：Progress APIを実行
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // Assert
        $response->assertOk();

        $response->assertJsonPath('study_streak', 0);

        $response->assertJsonPath('completed_lessons', 1);

        $this->travelBack();
    }

    public function test_guest_cannot_access_progress_without_json_header(): void
    {
        $response = $this->get('/api/progress');

        $response
            ->assertUnauthorized()
            ->assertJson([
                'message' => 'Unauthenticated.',
            ]);
    }

    public function test_progress_rejects_invalid_timezone(): void
    {
        //arrange
        $user = User::factory()->create();

        //act
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress?timezone=invalid');

        //assert
        $response->assertUnprocessable();
        $response->assertJsonValidationErrors([
            'timezone'
        ]);
    }


    public function test_progress_uses_requested_timezone_for_activity_and_streak(): void
    {
        // Arrange：現在日時を固定
        $this->travelTo(
            now('UTC')->setDate(2026, 11, 30)->setTime(18, 0)
        );

        $user = User::factory()->create();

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

        // 日本時間の午前0時直前と直後
        $quizRecords = [
            ['2026-11-30 14:59:59', 10],
            ['2026-11-30 15:00:00', 20],
        ];

        foreach ($quizRecords as $record) {
            QuizResult::factory()->create([
                'user_id' => $user->id,
                'lesson_id' => $lesson->id,
                'status' => 'completed',
                'completed_at' => $record[0],
                'xp_earned' => $record[1],
            ]);
        }

        // Act：日本時間で学習進捗を取得
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress?timezone=Asia%2FTokyo');

        // Assert
        $response->assertOk();

        $response->assertJsonCount(7, 'learning_activity');

        $response->assertJsonPath(
            'learning_activity.0.date',
            '2026-11-25'
        );

        $response->assertJsonPath(
            'learning_activity.5',
            [
                'date' => '2026-11-30',
                'completed_quizzes' => 1,
                'xp_earned' => 10,
            ]
        );

        $response->assertJsonPath(
            'learning_activity.6',
            [
                'date' => '2026-12-01',
                'completed_quizzes' => 1,
                'xp_earned' => 20,
            ]
        );

        $response->assertJsonPath('study_streak', 2);

        // UTCで集計した場合との比較
        $utcResponse = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress?timezone=UTC');

        $utcResponse->assertOk();

        $utcResponse->assertJsonPath(
            'learning_activity.6',
            [
                'date' => '2026-11-30',
                'completed_quizzes' => 2,
                'xp_earned' => 30,
            ]
        );

        $utcResponse->assertJsonPath('study_streak', 1);

        $this->travelBack();
    }


    public function test_progress_defaults_to_utc_timezone(): void
    {
        // Arrange：現在日時を固定
        $this->travelTo(
            now('UTC')->setDate(2026, 11, 30)->setTime(18, 0)
        );

        $user = User::factory()->create();

        // Act：タイムゾーンを指定せず取得
        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress');

        // UTCを明示的に指定して取得
        $utcResponse = $this->actingAs($user, 'sanctum')
            ->getJson('/api/progress?timezone=UTC');

        // Assert
        $response->assertOk();
        $utcResponse->assertOk();

        $response->assertJsonCount(7, 'learning_activity');

        $response->assertJsonPath(
            'learning_activity.0.date',
            '2026-11-24'
        );

        $response->assertJsonPath(
            'learning_activity.6.date',
            '2026-11-30'
        );

        // タイムゾーン未指定とUTC指定の結果が一致
        $this->assertSame(
            $utcResponse->json(),
            $response->json()
        );

        $this->travelBack();
    }
}
