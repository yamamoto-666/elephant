# Elephant データベース設計書

## 1. 概要

Elephantは日本語話者向けの英語学習Webアプリケーションです。

データベースにはPostgreSQLを採用し、LaravelのEloquent ORMを使用してデータの取得・更新を行います。

### 使用技術

| 項目 | 技術 |
| --- | --- |
| RDBMS | PostgreSQL 17 |
| ORM | Laravel Eloquent |
| マイグレーション | Laravel Migration |
| 開発環境 | Docker Compose |
| テスト環境 | SQLite / PostgreSQL |
| ER図 | dbdiagram.io / DBML |

## 2. ER図

### アプリケーション用ER図

![Application ER Diagram](./er-diagram.png)

Elephant独自のアプリケーション用テーブル22個を掲載しています。

### 完全版ER図

![Full ER Diagram](./er-diagram-full.png)

LaravelおよびSanctumの管理用テーブルを含む全31テーブルを掲載しています。

### DBML定義

- [アプリケーション用DBML](./schema-core.dbml)
- [完全版DBML](./schema.dbml)

## 3. テーブル一覧

### ユーザー管理

| テーブル | 役割 |
| --- | --- |
| users | ユーザー情報・認証情報・XP・レベル |
| user_settings | 言語・学習目標・通知設定 |

### 学習コンテンツ

| テーブル | 役割 |
| --- | --- |
| courses | 学習コース |
| units | コース内の学習単元 |
| lessons | 学習レッスン |
| questions | 問題・解説 |
| answers | 選択肢・正誤情報 |
| words | 英単語・日本語訳・例文 |

### クイズ・復習

| テーブル | 役割 |
| --- | --- |
| quiz_results | クイズセッション・スコア・獲得XP |
| user_answers | ユーザーの回答履歴 |
| quiz_result_questions | 復習クイズの出題対象 |
| question_bookmarks | 問題のブックマーク |

### 学習管理

| テーブル | 役割 |
| --- | --- |
| user_progress | ユーザーごとのレッスン進捗 |
| favorites | 英単語のお気に入り |
| study_logs | 学習時間・学習履歴 |
| streaks | 連続学習日数の保存 |
| learning_goals | 学習目標のマスター |
| user_learning_goals | ユーザーと学習目標の関連付け |

### 拡張機能

| テーブル | 役割 |
| --- | --- |
| notifications | 通知情報 |
| subscriptions | サブスクリプション情報 |
| ai_conversations | AIとの会話情報 |
| ai_messages | AIとのメッセージ履歴 |

一部のテーブルは将来の機能拡張を想定して用意しています。テーブルの存在は、対応する画面やAPIの実装完了を意味しません。

現在の学習活動と連続学習日数は、完了済みの通常クイズを基に集計しています。

### フレームワーク管理用

| テーブル | 役割 |
| --- | --- |
| sessions | セッション管理 |
| personal_access_tokens | SanctumのAPIトークン管理 |
| password_reset_tokens | パスワードリセット用トークン |
| cache | キャッシュ |
| cache_locks | キャッシュの排他制御 |
| jobs | キューによる非同期処理 |
| job_batches | ジョブの一括管理 |
| failed_jobs | 失敗したジョブの管理 |
| migrations | マイグレーション履歴 |

## 4. 主な設計方針

### 4.1 学習コンテンツの階層構造

学習コンテンツをCourse、Unit、Lesson、Question、Answerに分割しています。

各階層を独立したテーブルとして管理することで、データの重複を抑え、コースやレッスンの追加・変更を容易にしています。

親IDとorder_numberの組み合わせにユニーク制約を設定し、同一階層内で表示順序が重複することを防止しています。

### 4.2 クイズ結果と回答履歴の分離

quiz_resultsにはクイズ単位の結果を保存し、user_answersには問題単位の回答履歴を保存します。

これにより、スコアの取得、回答履歴の表示、誤答問題の抽出、復習機能を実現しています。

quiz_typeによって通常クイズと復習クイズを区別します。

### 4.3 複合外部キーによる整合性の確保

user_answersには以下の複合外部キーを設定しています。

- (answer_id, question_id) → answers(id, question_id)
- (quiz_result_id, user_id) → quiz_results(id, user_id)

これにより、別の問題に属する選択肢や、クイズ結果の所有者と一致しない回答データの登録をデータベースレベルで防止します。

### 4.4 ユニーク制約による重複防止

以下の組み合わせにユニーク制約を設定しています。

| テーブル | 対象カラム |
| --- | --- |
| user_answers | quiz_result_id, question_id |
| user_progress | user_id, lesson_id |
| question_bookmarks | user_id, question_id |
| favorites | user_id, word_id |
| user_learning_goals | user_id, learning_goal_id |

quiz_result_questionsにはquiz_result_idとquestion_idによる複合主キーを設定しています。

アプリケーション側の入力検証に加え、データベース側でも重複登録を防止します。

### 4.5 インデックスによる検索効率化

復習対象の問題を抽出する際には、ユーザーごとの問題に対する最新回答を取得します。

この検索を効率化するため、user_answersに以下の複合インデックスを設定しています。

`(user_id, question_id, answered_at DESC, id DESC)`

回答日時が同一の場合はIDによって順序を確定します。

### 4.6 トランザクションと排他制御

クイズ完了処理では、スコア計算、クイズ結果の更新、学習進捗の更新、XPの付与をトランザクション内で行います。

PostgreSQLの行ロックを利用し、並行リクエストによる回答の重複登録やXPの二重付与を防止する設計としています。

### 4.7 外部キーの削除時動作

ユーザーに従属するデータには主にON DELETE CASCADEを設定しています。

学習コンテンツを参照する外部キーには主にON DELETE RESTRICTを設定し、参照されている学習コンテンツの意図しない削除を防止しています。

### 4.8 タイムゾーン管理

日時はUTCとして管理します。

学習進捗APIではブラウザから送信されたタイムゾーンを使用し、学習活動と連続学習日数を利用者の現地時間に基づいて集計します。

タイムゾーンが指定されていない場合はUTCを使用します。

## 5. テストによる品質保証

2026年12月14日時点のバックエンドテスト実績です。

| 環境 | 結果 | Assertions |
| --- | --- | --- |
| SQLite | 162件成功・5件スキップ | 1,183 |
| PostgreSQL | 167件成功 | 1,230 |

PostgreSQL環境では並行処理テスト5件を含む全テストが成功しています。

## 6. スキーマの管理方針

データベース構造の変更はLaravelのマイグレーションによって管理します。

ER図とDBMLは、2026年12月14日にPostgreSQLから取得したスキーマを基に作成しています。

マイグレーションをデータベース設計の変更元とし、構造変更時にはDBMLおよびER図も更新します。

PostgreSQL固有のCHECK制約やインデックスの降順指定など、DBML上で完全に表現していない情報については注記を参照してください。