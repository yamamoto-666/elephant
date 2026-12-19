# 🐘 Elephant — English Learning Application

![Next.js](https://img.shields.io/badge/Next.js-16.4.5-black)
![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20)
![PHP](https://img.shields.io/badge/PHP-8.5-777BB4)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED)
[![Backend CI](https://github.com/yamamoto-666/elephant/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/yamamoto-666/elephant/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/yamamoto-666/elephant/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/yamamoto-666/elephant/actions/workflows/frontend-ci.yml)
[![E2E CI](https://github.com/yamamoto-666/elephant/actions/workflows/e2e-ci.yml/badge.svg?branch=main)](https://github.com/yamamoto-666/elephant/actions/workflows/e2e-ci.yml)
![Backend Tests](https://img.shields.io/badge/Backend%20Tests-167%20passed-brightgreen)
![Frontend Tests](https://img.shields.io/badge/Frontend%20Tests-266%20passed-brightgreen)
![E2E Tests](https://img.shields.io/badge/Playwright-105%20passed-brightgreen)
![Total Tests](https://img.shields.io/badge/Total%20Tests-538%20passed-brightgreen)

## アプリケーション概要

Elephantは、日本語話者向けの英語学習Webアプリケーションです。

コースやレッスンを選択して4択クイズに挑戦し、
回答履歴、学習進捗、経験値（XP）、連続学習日数を管理できます。

また、間違えた問題やブックマークした問題を対象とした
復習機能を備えています。

フロントエンドにはNext.js・TypeScript、
バックエンドにはLaravel、
データベースにはPostgreSQLを採用しています。

## 開発背景・目的

自身の英語学習経験をもとに、
学習の継続と効率的な復習を支援するアプリケーションとして
Elephantを個人開発しています。

機能の実装だけではなく、API設計、データベース設計、
認証・認可、データの整合性、セキュリティ、
自動テストを重視して開発しています。

## 開発実績

2026年12月19日時点

| 項目 | 実績 |
| --- | --- |
| REST API | 21エンドポイント |
| バックエンド自動テスト | 167件成功 |
| フロントエンド自動テスト | 266件成功 |
| Reactコンポーネントテスト | 192件成功（19コンポーネント） |
| Playwright E2Eテスト | 105件成功 |
| 自動テスト合計 | 538件成功 |
| バックエンドAssertions | 1,230件 |
| 並行処理テスト | 5件成功 |
| API認証 | Laravel Sanctum |
| Rate Limiting | 全21 APIに適用 |
| TypeScript | エラー0件 |
| ESLint | エラー・警告0件 |
| Production Build | 成功 |
| CI | GitHub Actions（SQLite・PostgreSQL） |
| Frontend CI | GitHub Actions（ESLint・TypeScript・Vitest・Build） |
| E2E CI | GitHub Actions（Playwright・Chromium） |

## 主な機能

- ユーザー登録・ログイン・ログアウト
- コース検索・難易度フィルター
- レッスン別の4択クイズ
- 回答の正誤判定
- クイズの途中再開
- 回答履歴・スコアの保存
- 経験値（XP）・レベル管理
- 学習進捗ダッシュボード
- コース別の達成率
- 直近7日間の学習活動
- 連続学習日数（Study Streak）
- 誤答に基づく復習対象の抽出
- 問題のブックマーク
- 誤答・ブックマークを対象とした復習クイズ
- ゲストユーザー向けクイズ

未ログインの場合もクイズに挑戦できますが、
回答履歴・XPは保存されません。

## 画面紹介

掲載画像はローカル開発環境で撮影しました。クイズ結果・復習クイズ・学習活動の3枚は2026年12月11日に更新しています。学習データは各画像の撮影時点の表示例です。

コースを選び、ユニット内のレッスンから4択クイズに進みます。回答後は正誤を確認でき、全問回答すると正解数・正解率が表示されます。

### トップページ

英語学習サービスの紹介ページです。象のロゴと青・紫を基調としたビジュアルで、レッスンや毎日の学習、進捗管理、AI英会話のコンセプトを紹介しています。登録・ログイン画面は実装済みです。AI英会話は今後実装予定です。

![Elephantのトップページ](docs/screenshots/home.png)

### コース一覧（PC）

コース名の検索と、All・Beginner・Intermediate・Advancedの難易度フィルターに対応しています。カードにはコース画像・難易度・コース名・レッスン数を表示し、「View lessons」から詳細へ進めます。デモデータでは初級の「Daily English」（6レッスン）を表示します。

![PCでのコース一覧：Daily Englishと検索・難易度フィルター](docs/screenshots/courses-desktop.png)

### コース詳細

ユニットごとにレッスン一覧を表示し、「Start」からクイズを開始できます。画像では「Greetings」のレッスンと「Shopping and Dining」のユニットを表示しています。

コース名・説明・難易度・レッスン数をAPIから取得しています。画像はSeederで登録する「Daily English」、2ユニット・6レッスンのデモ教材です。コース詳細の進捗バーは学習進捗APIと連携し、実際の進捗率と完了レッスン数を表示します。未ログイン時は0%とログイン案内を表示します。

![コース詳細：ユニットとレッスン一覧](docs/screenshots/course-detail.png)

### コース一覧（モバイル）

狭い画面では上部にロゴとメニューボタンを配置し、検索欄・難易度フィルター・コースカードを縦に並べて表示します。

<img src="docs/screenshots/courses-mobile.png" alt="モバイルでのコース一覧：上部メニューと縦並びのコースカード" width="360">

### クイズ回答画面

4択から回答を選び、「Check Answer」で正誤を確認します。画像はゲストユーザーでの正解時の表示です。

![クイズ回答画面：選択した回答と正解のフィードバック](docs/screenshots/quiz.png)

### クイズ結果

ログイン後に完了したクイズの正解数・不正解数・正解率（Accuracy）・獲得XP・回答一覧を確認できます。コースへ戻る操作と、次のレッスンへの移動に対応しています。画像は5問全問正解・正解率100%・獲得XP 0の表示例です。同じレッスンでXPを獲得済みの場合、再挑戦ではXPを付与しません。

![クイズ結果：5問全問正解・正解率100%・獲得XP・回答一覧](docs/screenshots/quiz-result.png)


### 学習進捗

合計XP・レベル・完了レッスン数・平均スコアと、コース別の達成率を確認できます。

![学習進捗：基本統計とコース別の達成率](docs/screenshots/progress-overview.png)

### 学習活動

「Learning」では直近7日間の学習活動を棒グラフで確認し、完了クイズ数と獲得XPを切り替えられます。画像はCompleted Quizzesを選択した状態で、日別の完了回数と合計8回を表示しています。

![学習活動：直近7日間の完了クイズ数の棒グラフ](docs/screenshots/progress-activity.png)

### 連続学習日数

「Study streak」では現在の連続学習日数、今週の学習状況、30日目標への進捗を確認できます。

![連続学習日数：今週の学習状況と30日目標](docs/screenshots/progress-streak.png)

### 復習画面

誤答・ブックマークをレッスン別にまとめ、All・Mistakes・Bookmarksで対象を切り替えられます。画像はクイズ回答前に撮影した復習対象の表示例です。

![復習画面：対象問題数・誤答数・ブックマーク数とレッスン一覧](docs/screenshots/review.png)

### 復習クイズ

「Start Review」から、選択したレッスンの誤答・ブックマークを対象とする復習クイズを開始できます。出題画面は`reviewId`のセッションを検証し、そのセッションに保存された対象問題だけを取得します。画像は「Review Quiz」と表示された3問の復習クイズです。

![復習クイズ：Review Quiz表示と対象問題の出題](docs/screenshots/review-quiz.png)

## 現在の実装状況

| 機能 | 実装状況 |
| --- | --- |
| トップページ | サービス紹介・学習機能の紹介画面を実装 |
| コース一覧 | APIから取得し、コース名検索・難易度フィルター・再読み込みに対応 |
| コース詳細 | コース情報・ユニット・レッスン一覧をAPIから取得。学習進捗APIと連携し、進捗率・完了レッスン数を表示 |
| クイズ画面 | APIから問題・選択肢を取得し、回答の正誤判定、次の問題への移動、スコア表示、再挑戦に対応 |
| ユーザー認証 | 登録・ログイン画面、ログイン状態・ユーザー名の表示、ログアウトに対応 |
| 学習履歴・XP | ログイン時のクイズ開始・回答保存・終了APIを画面に接続済み。完了時に採点・XP付与 |
| クイズ結果 | 正解数・不正解数・正解率・獲得XP・回答一覧・誤答の正解と解説を表示。次のレッスンへの移動に対応 |
| 学習進捗 | API・画面とも実装済み。基本統計・コース別進捗・7日間の学習活動・連続学習日数を表示 |
| 復習対象の抽出 | 完了済みクイズの最新回答が不正解の問題を取得し、ブックマークと合わせてレッスン別に集計するAPIと専用画面を実装 |
| 問題のブックマーク | 一覧・追加・解除APIとクイズ画面のブックマーク操作を実装 |
| 復習クイズ | 対象問題を保存した復習セッションを開始し、対象問題のみの出題・回答保存・完了・結果表示に対応 |

未ログインのクイズは履歴・XPを保存しません。ログイン時は開始記録・セッションの取得後に回答でき、取得に失敗した場合はエラーと再試行を表示します。「Finish Quiz」で完了した通常クイズが学習進捗へ反映されます。復習クイズはXP付与・通常クイズの進捗集計の対象外です。トップページで紹介しているAI英会話は未実装です。

## バックエンドの設計

- **回答の検証：** クイズの所有者・進行状態、問題とレッスンの関連、選択肢と問題の関連、同じ問題への重複回答を確認します。別の問題に属する選択肢の送信は拒否します。
- **クイズ完了：** 全問回答を条件に、正解率を100点満点のスコアとして保存します。
- **XP付与：** 通常クイズの正解1問につき10XP。復習クイズには付与しません。同じユーザー・レッスンにXP付与済みの結果がある場合、再挑戦では付与しません。0XPだった場合は付与済みにならず、次回以降に獲得できます。
- **データ更新：** 完了処理をトランザクションでまとめ、ユーザーとクイズ結果に`lockForUpdate()`を指定しています。実際のロック動作は使用するDBに依存します。
- **結果の取得：** 本人の完了済みクイズのみ取得でき、問題順の回答履歴・正解・解説と、同じコース内の次のレッスンIDを返します。
- **進捗集計：** 完了済みの通常クイズを対象とし、復習クイズは除外します。完了レッスン数は重複除外し、平均スコアは再挑戦も含む完了済み通常クイズ全体から算出します。コース別進捗・直近7日間の日別完了回数とXP・連続学習日数も返します。
- **日付の扱い：** ブラウザから利用者のタイムゾーンを取得し、学習進捗APIへ送信します。データベースではUTCで日時を管理し、学習活動・連続学習日数は利用者のタイムゾーンに合わせて集計します。タイムゾーン未指定時はUTCを使用します。日本時間の日付境界とUTCの集計結果の違いは自動テストで検証しています。
- **復習対象：** 本人の完了済みクイズに限定し、問題ごとの最新回答（`answered_at`、同時刻ならIDの降順）が不正解の場合だけ抽出します。後の完了済みクイズで正解した問題は誤答対象から外れます。
- **ブックマーク・復習集計：** ブックマークはユーザー・問題単位で重複を防ぎます。誤答とブックマークを統合した総問題数は重複除外し、それぞれの件数・問題IDをレッスン別に返します。

## バックエンドのテスト

```bash
cd backend
php artisan test
```

**2026年12月17日実行結果：**

| 環境 | 結果 | アサーション |
| --- | --- | --- |
| SQLite（インメモリ） | 162件成功・5件スキップ | 1,183件 |
| PostgreSQL（専用テストDB） | 167件成功 | 1,230件 |

SQLiteでスキップする5件は、PostgreSQLの行ロックを使う並行処理テストです。PostgreSQLテストは`elephant_testing`専用DBを使用し、接続先をテスト基底クラスで検証します。

```bash
# リポジトリのルートから実行
docker compose exec backend php artisan test --compact
docker compose exec backend ./vendor/bin/phpunit --configuration=phpunit.pgsql.xml
```

PostgreSQLテストには、`backend/phpunit.pgsql.xml`に指定された専用DBと接続権限をあらかじめ用意してください。

主な検証内容：

- ユーザー登録・ログイン・ログアウト
- 未認証ユーザーのアクセス制限
- 他ユーザーのクイズへの操作拒否
- 問題取得APIに正解情報が含まれないこと
- 単問回答APIのレスポンス項目と正誤判定
- 別の問題に属する選択肢の送信拒否
- 重複回答・未回答状態での終了の拒否
- 採点・XP付与・同一レッスンでのXP再付与防止
- ユーザーごとの進捗集計
- 結果取得の所有者・完了状態の検証、回答順・正解・解説・次レッスンの取得
- コース別進捗・7日間の学習活動・連続学習日数・不正なタイムゾーンの拒否
- 最新の完了済み回答による誤答抽出、後から正解した問題・他ユーザー・進行中クイズの除外
- ブックマークの追加・解除・重複防止・ユーザー間の分離
- 復習対象の統合・重複除外・レッスン別集計、クイズ種別の判定
- 初期データの件数・選択肢数・正解数・再実行時の重複防止

## フロントエンドのテスト

Vitest、jsdom、React Testing Libraryを使用した自動テスト環境を構築しています。

API共通関数全9個の単体テストと、既存19個のReactコンポーネントを対象としたコンポーネントテストを実装しています。

### API共通関数の単体テスト

| テスト対象 | テスト件数 |
| --- | ---: |
| API URL生成 | 6 |
| CSRFトークン | 8 |
| 学習進捗 | 11 |
| 復習機能 | 16 |
| ブックマーク | 16 |
| クイズ関連 | 17 |
| 合計 | 74 |

### コンポーネントテスト

React Testing LibraryとVitestを使用し、既存の19コンポーネントを対象にテストを実装しています。

| コンポーネント | テスト件数 |
| --- | ---: |
| AuthStatus | 17 |
| BookmarkButton | 10 |
| CourseCard | 8 |
| CourseProgress | 10 |
| CourseTabs | 16 |
| FeatureCard | 4 |
| Header | 6 |
| Hero | 3 |
| LearningActivity | 9 |
| LessonItem | 9 |
| ProgressStats | 7 |
| ProgressTabs | 8 |
| QuizResult | 24 |
| ReviewLessonCard | 12 |
| ReviewStats | 6 |
| ReviewTabs | 9 |
| Sidebar | 10 |
| SidebarLayout | 5 |
| StudyStreak | 19 |
| **合計** | **192** |

### フロントエンドテストの集計

| テスト分類 | テストファイル数 | テスト件数 |
| --- | ---: | ---: |
| API共通関数の単体テスト | 6 | 74 |
| Reactコンポーネントテスト | 19 | 192 |
| **合計** | **25** | **266** |

### コンポーネントテストの検証範囲

- Propsに応じた表示と再描画
- ユーザーのクリック操作とコールバック関数
- タブ切り替え、メニュー開閉、状態管理
- APIリクエストと非同期処理
- 読み込み中、空データ、通信失敗時の表示
- API通信の再試行とAbortControllerによるキャンセル
- 認証状態、ログアウト、CSRFトークンの受け渡し
- 処理中のボタン無効化と追加操作の防止
- 正解率の計算、四捨五入、ゼロ除算対策
- アクセシビリティ属性とリンク先URL

外部APIや一部の子コンポーネント、グラフ描画ライブラリは必要に応じてモック化しています。

既存19コンポーネントすべてにテストを実装していますが、コードカバレッジ100%を意味するものではありません。
実際のHTTP通信、ブラウザ上の画面遷移、レスポンシブ表示などは、PlaywrightによるE2Eテストでも検証しています。

2026年12月17日時点で、API単体テスト74件とコンポーネントテスト192件の合計266件が成功しています。

### テスト設計

- fetchをモックし、バックエンドやDBに依存せず実行
- 正常系・異常系・HTTPステータスコード別の処理を検証
- Cookie認証とCSRFトークンの処理を検証
- タイムゾーンとUTCへのフォールバックを検証
- AbortSignalの引き渡しと通信エラーの伝播を検証
- satisfies演算子によるモックデータの型安全性を確保
- テスト終了後にモックや環境変数などの状態を復元

### 実行コマンド

| コマンド | 内容 |
| --- | --- |
| `docker compose exec frontend npm run test` | 全テストを実行 |
| `docker compose exec frontend npm run test:watch` | 変更を監視してテスト |
| `docker compose exec frontend npx tsc --noEmit` | 型チェック |
| `docker compose exec frontend npm run lint` | ESLint |
| `docker compose exec frontend npm run build` | 本番ビルド |

API単体テストでは実際のHTTP通信を行わないため、バックエンドとの結合やブラウザ上の操作全体を保証するものではありません。

## E2Eテスト（Playwright）

Playwrightを使用し、実際のChromiumブラウザから
Next.js、Laravel API、PostgreSQLを連携させたテストを実行します。
API単体テストやコンポーネントテストとは異なり、
実際のHTTP通信とデータベースへの保存を伴う検証です。

### テスト実績

2026年12月17日、E2E専用データベースを初期化した状態から
全105件のテストを一括実行し、すべて成功しました。

| テスト分類 | テスト件数 |
| --- | ---: |
| スモークテスト | 4 |
| ユーザー認証 | 10 |
| コース・レッスン | 16 |
| クイズAPI | 7 |
| クイズ画面・途中再開 | 5 |
| クイズ完了・採点・XP | 10 |
| ブックマーク | 10 |
| 復習クイズ | 16 |
| 学習進捗 | 12 |
| レスポンシブ表示 | 15 |
| **合計** | **105** |

実行時間：2.7分（ローカル環境、1 worker、Chromium）。

### 自動テスト全体の集計

| テスト分類 | テスト件数 |
| --- | ---: |
| Laravel（PostgreSQL） | 167 |
| API共通関数の単体テスト | 74 |
| Reactコンポーネントテスト | 192 |
| Playwright E2Eテスト | 105 |
| **合計** | **538** |

SQLiteとPostgreSQLで重複して実行するテストは
合計件数に二重計上していません。

### E2E専用環境

通常の開発環境とE2E環境をDocker Composeの
プロジェクト、ポート、ネットワーク、ボリュームで分離しています。

| 項目 | 通常開発環境 | E2E環境 |
| --- | --- | --- |
| Composeファイル | compose.yaml | compose.e2e.yaml |
| Composeプロジェクト | elephant | elephant-e2e |
| Frontend | localhost:3000 | 127.0.0.1:3001 |
| Backend | localhost:8000 | 127.0.0.1:8001 |
| PostgreSQL | 開発用DB | elephant_e2e |
| DBボリューム | db-data | e2e-db-data |
| セッションCookie | 開発環境の設定 | elephant_e2e_session |
| Next.js生成ファイル | frontend-next-data | e2e-frontend-next-data |

E2E環境のPostgreSQLはホストにポートを公開せず、
専用Dockerネットワーク内から接続します。

E2E環境では、CORSの許可オリジンとSanctumの
stateful domainsを専用のフロントエンドに設定しています。

### 必要な環境

- Docker DesktopおよびDocker Compose
- Node.js 24を推奨、npm
- Python 3（E2E環境変数ファイルの生成用）
- Bash

Playwrightの実行環境はホスト側に構築します。
バックエンドとフロントエンドのアプリケーションはDockerで起動します。

### 初回セットアップ

以下はリポジトリのルートディレクトリから実行します。

通常開発環境の初回セットアップを完了し、
backend/vendorが存在することを確認してください。
E2Eバックエンドはこの依存ライブラリを利用します。

#### 1. E2E環境変数の作成

既存の.env.e2eがある場合は上書きしません。

```bash
python3 <<'ENV'
import base64
import os
import secrets

fd = os.open(
    ".env.e2e",
    os.O_WRONLY | os.O_CREAT | os.O_EXCL,
    0o600,
)

with os.fdopen(fd, "w") as f:
    key = base64.b64encode(secrets.token_bytes(32)).decode()
    f.write(f"E2E_APP_KEY=base64:{key}\n")
    f.write(f"E2E_DB_PASSWORD={secrets.token_hex(32)}\n")
ENV
```

.env.e2eはGit管理対象外です。
APP_KEYやDBパスワードをリポジトリへ登録しないでください。

既存のDBボリュームがある場合は、DBパスワードを
不用意に再生成しないでください。

#### 2. E2E環境の起動

```bash
docker compose --env-file .env.e2e \
  -f compose.e2e.yaml up -d --build
```

#### 3. E2E専用データベースの初期化

```bash
bash scripts/reset-e2e.sh
```

確認メッセージが表示されたら、E2Eデータを
削除してよい場合に限り、elephant_e2eと入力します。

この処理はE2E専用DBの全テーブルを再構築し、
LearningContentSeederで学習データを再投入します。

**通常開発用DBや本番DBに対して実行しないでください。**

#### 4. Playwrightのインストール

```bash
cd frontend
npm ci
npx playwright install chromium
cd ..
```

#### 5. テストの実行

```bash
cd frontend
npm run test:e2e
cd ..
```

### テスト実行コマンド

以下はfrontendディレクトリで実行します。

| コマンド | 内容 |
| --- | --- |
| `npm run test:e2e` | 全105件を実行 |
| `npm run test:e2e -- e2e/auth.spec.ts` | 認証テストのみ実行 |
| `npm run test:e2e -- --list` | テスト一覧を表示 |
| `npm run test:e2e:ui` | Playwright UIモード |
| `npm run test:e2e:report` | HTMLレポートを表示 |

### テスト設計

- テストユーザーごとに一意なメールアドレスを生成
- ブラウザコンテキストによるCookie・セッションの分離
- Laravel SanctumによるCookie認証とCSRF通信
- HTTPステータスとAPIレスポンス、画面表示の検証
- 他ユーザーの学習履歴やクイズへのアクセス拒否
- クイズ完了時の採点・XP付与・二重付与防止
- 復習対象の抽出・重複除外・復習完了後の状態変化
- 学習進捗・連続学習日数・ユーザー間のデータ分離
- 画面サイズ別の表示・操作・横方向のはみ出し検証
- 共通ヘルパーによる認証・クイズ操作の再利用

画面サイズは390×844、768×1024、1440×900の
3種類を使用しています。

### テストデータの管理

テスト実行によってユーザー、回答履歴、
クイズ結果、セッションなどが蓄積されます。

初期状態から再実行する場合は、Playwrightを停止した状態で
scripts/reset-e2e.shを実行してください。

初期化スクリプトでは次の安全対策を実施します。

- Docker Composeプロジェクト名をelephant-e2eに固定
- 利用者による確認文字列の入力
- PostgreSQLのDB名、ユーザー名、ホスト、ポートの検証
- 実際の接続先DB名とユーザー名のSQLによる検証
- E2E用ではないメールアドレスのユーザーが存在する場合は中止
- 接続先の確認と初期化を同一PHPプロセス内で実行
- マイグレーションとシード実行後のデータ件数検証

初期化後は1コース、2ユニット、6レッスン、
30問、120選択肢が登録され、ユーザーは0件になります。

検証条件を満たさない場合や初期化に失敗した場合は、
処理を中断します。E2Eサービスが停止したままになる場合があります。

### レポートと障害調査

テスト失敗時は、スクリーンショット、動画、
Playwright Traceを保存します。

HTMLレポートやテスト結果、認証状態、
環境変数ファイルはGit管理対象外です。

### E2E環境の停止

```bash
docker compose --env-file .env.e2e \
  -f compose.e2e.yaml down
```

通常の停止操作ではDBボリュームを削除しません。

### 現時点の検証範囲と制約

- Chromiumを対象とし、Firefox・WebKit・実機は未検証
- レスポンシブテストは画面サイズによる検証
- E2E環境はNext.jsの開発サーバーを使用
- E2E環境ではCACHE_STOREにarrayを使用するため、リクエスト間で永続化されるキャッシュやRate Limitingの動作は検証対象外
- Rate LimitingはLaravel側のFeatureテストで別途検証
- テスト成功件数はコードカバレッジ100%を意味しない
- GitHub ActionsによるCIでの自動実行は今後対応予定

## 技術構成

バージョンはリポジトリの依存関係定義に基づきます。

| 分類 | 技術 |
| --- | --- |
| フロントエンド | Next.js 16.4.5（App Router）、React 19.3.0、TypeScript 5 |
| スタイリング・グラフ | Tailwind CSS 4、Recharts 3 |
| バックエンド | Laravel 13（`^13.17`）。現在の`composer.lock`でのインストールにはPHP 8.4.1以上が必要。DockerはPHP 8.5 |
| 認証 | Laravel Sanctum 4、セッション・Cookie認証 |
| データベース | Docker環境はPostgreSQL 17。Dockerを使わないローカル環境はSQLite（`.env.example`の既定値） |
| テスト・静的チェック | PHPUnit 12、Vitest 5、React Testing Library、Playwright、ESLint 9 |

## ディレクトリ構成

```text
Elephant/
├── backend/
│   ├── app/
│   │   ├── Http/Controllers/   # API・認証処理
│   │   ├── Http/Resources/     # APIレスポンス整形
│   │   ├── Models/            # Eloquentモデル
│   │   └── Services/          # 復習対象の抽出・集計
│   ├── config/               # DB・セッション・CORSなどの設定
│   ├── database/             # マイグレーション・Factory・Seeder
│   ├── routes/               # api.php / web.php
│   └── tests/                # 認証・クイズ・進捗・復習・ブックマークのテスト
├── frontend/
│   ├── e2e/                  # Playwright E2Eテスト
│   ├── playwright.config.ts  # Playwright設定
│   ├── public/images/        # ロゴ・コース画像など
│   └── src/
│       ├── app/              # トップ・認証・コース・クイズ・結果・進捗画面
│       ├── components/       # 共通UI
│       ├── data/             # 旧コース仮データ（現在の詳細画面では未使用）
│       ├── lib/              # API URL・CSRF Cookie取得
│       └── types/            # 型定義
├── docs/screenshots/         # README掲載用の画面画像
├── scripts/reset-e2e.sh      # E2E専用DBの安全な初期化
├── compose.e2e.yaml          # E2E専用Docker構成
├── compose.yaml             # 開発用Docker構成
└── README.md
```

## Dockerでの起動(開発用)

### 必要な環境

- Docker Desktop(`docker compose`が使えること)

### 初回セットアップ

以下はリポジトリのルートディレクトリから実行します。環境変数ファイルの作成は初回のみです。既存の`.env`や`backend/.env`、`frontend/.env.local`がある場合は上書きせず、必要な設定を編集してください。

直下の`.env.example`にある`change-me`は開発用の仮のパスワードです。手順2で任意の値に変更し、`backend/.env`の`DB_PASSWORD`にも同じ値を設定してください。

PostgreSQLの`POSTGRES_PASSWORD`は、DBボリュームを最初に初期化するときに使用されます。既存DBのパスワードは、`.env`の変更やコンテナの再作成だけでは変わりません。データを残して変更する場合は、PostgreSQL側のユーザーパスワードを変更し、直下の`.env`と`backend/.env`も合わせて更新してください。`docker compose down -v`はDBデータを削除するため、データを破棄して初期化し直す場合だけ使用してください。

```bash
# 1. 環境変数ファイルを用意(初回のみ)
cp .env.example .env
cp backend/.env.example backend/.env
cat > frontend/.env.local <<'EOF'
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
EOF

# 2. 直下の .env の POSTGRES_PASSWORD を任意の値に変更し、
#    backend/.env のDB設定をDocker用に書き換える(下の表を参照)

# 3. 依存関係をインストール
docker compose run --rm backend composer install

# 4. 起動
docker compose up -d --build

# 5. 初期設定
docker compose exec backend php artisan key:generate
docker compose exec backend php artisan migrate
docker compose exec backend php artisan db:seed --class=LearningContentSeeder
```

ブラウザで **http://localhost:3000** を開きます。

APIは **http://localhost:8000/api/courses** で確認できます。

### backend/.env のDB設定

`.env.example`の既定値はSQLiteです。`DB_CONNECTION`を変更し、ほかのDB設定は行頭の`#`を外して、以下の値を設定してください。

| 項目 | 値 |
| --- | --- |
| DB_CONNECTION | pgsql |
| DB_HOST | db |
| DB_PORT | 5432 |
| DB_DATABASE | 直下の`.env`の`POSTGRES_DB`と同じ値 |
| DB_USERNAME | 直下の`.env`の`POSTGRES_USER`と同じ値 |
| DB_PASSWORD | 直下の`.env`の`POSTGRES_PASSWORD`と同じ値 |

DBのヘルスチェックも`POSTGRES_USER`と`POSTGRES_DB`を参照します。Composeファイル内の`$$`は、Composeによる変数展開を避け、コンテナ内のシェルで環境変数を展開するための記法です。バックエンドはDBが接続を受け付ける状態になるまで待ってから起動します。

### Dockerのボリューム管理

| マウント先 | 管理方法 | 用途 |
| --- | --- | --- |
| /app | バインドマウント | フロントエンドのソースコード共有 |
| /app/node_modules | 匿名ボリューム | Node.jsの依存ライブラリ |
| /app/.next | 名前付きボリューム | Next.jsの生成ファイル |
| /var/lib/postgresql/data | 名前付きボリューム | PostgreSQLのデータ永続化 |

Next.jsの生成ファイルはfrontend-next-dataボリュームで管理し、ホスト側のファイルシステムから分離しています。

これにより、ホスト側のファイル同期などによる生成ファイルの重複リスクを低減します。

本番ビルドを検証する場合は、開発サーバーとの同時実行を避けるため、フロントエンドを停止して一時コンテナで実行します。

| コマンド | 内容 |
| --- | --- |
| `docker compose stop frontend` | 開発サーバーを停止 |
| `docker compose run --rm --no-deps frontend sh -c 'npm ci && npm run build'` | 一時コンテナで本番ビルド |
| `docker compose up -d --no-deps frontend` | 開発サーバーを再開 |

docker compose down -vを実行すると、PostgreSQLのデータボリュームも削除されるため注意してください。

### よく使うコマンド

| コマンド | 内容 |
| --- | --- |
| `docker compose up -d` | 起動 |
| `docker compose down` | 停止(DBのデータは残る) |
| `docker compose logs -f frontend` | ログを見る |
| `docker compose down -v` | 停止+DBのデータも削除 |

## データベース設計

PostgreSQLを採用し、主キー・外部キー・複合ユニーク制約・インデックスによってデータの整合性と検索効率を確保しています。

![ER Diagram](docs/database/er-diagram.png)

詳細は以下の設計資料を参照してください。

- [データベース設計書](docs/database/README.md)
- [完全版ER図](docs/database/er-diagram-full.png)
- [DBML定義](docs/database/schema.dbml)

## ローカルでの起動

### 必要な環境

- PHP 8.4.1以上とComposer（Docker環境はPHP 8.5。`composer.json`の指定は`^8.3`ですが、現在のロック済み依存関係は8.4.1以上を要求します）
- SQLiteを利用できるPHP環境（PDO SQLite）
- Node.js 20.9以上とnpm

以下はリポジトリのルートディレクトリから実行します。既存の環境を更新する場合は、設定済みの`.env`を保持してください。

### 1. バックエンド

初回セットアップ：

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
php artisan db:seed --class=LearningContentSeeder
php artisan serve --host=127.0.0.1 --port=8000
```

APIの確認先：`http://localhost:8000/api/courses`

### 2. フロントエンド

別のターミナルを開き、リポジトリのルートから実行します。

```bash
cd frontend
npm ci
# 初回のみ。既存ファイルがある場合は上書きせず設定を編集してください
cat > .env.local <<'EOF'
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
EOF
npm run dev
```

ブラウザーで **`http://localhost:3000`** を開きます。

| パス | 画面 |
| --- | --- |
| `/` | トップページ |
| `/register` | ユーザー登録 |
| `/login` | ログイン |
| `/courses` | コース一覧・検索・難易度フィルター |
| `/courses/{id}` | コース詳細・ユニット・レッスン一覧 |
| `/lessons/{id}/quiz` | レッスンのクイズ |
| `/quiz-results/{id}` | 保存済みクイズ結果・回答の振り返り（ログイン必須） |
| `/progress` | 学習進捗ダッシュボード（ログイン必須） |
| `/review` | 誤答・ブックマーク一覧と復習クイズ開始（ログイン必須） |

登録後はログイン画面でログインしてください。学習記録を確認するには、レッスンの全問に回答し、「Finish Quiz」で結果画面に移動した後、`/progress`を開きます。

### 接続設定と現時点の制約

- API接続先は`frontend/.env.local`の`NEXT_PUBLIC_API_BASE_URL`で設定し、`frontend/src/lib/api.ts`でURLを組み立てます。開発環境では`http://localhost:8000`を指定してください。
- 学習進捗画面とコース詳細画面は、共通関数`getProgress()`を利用して学習進捗APIに接続します。API接続先は`NEXT_PUBLIC_API_BASE_URL`に統一しています。
- `backend/config/cors.php`では、環境変数`FRONTEND_URL`で許可するオリジンを設定します。既定値は`http://localhost:3000`で、E2E環境では`http://127.0.0.1:3001`を使用します。
- クイズの回答送信では、`/sanctum/csrf-cookie`からCookieを取得してCSRFトークンを送信します。画面は`localhost:3000`で開いてください。
- クイズは認証確認・問題取得・開始記録とセッションの取得中に読み込み表示を行います。初期化に失敗した場合はエラー画面から再試行できます。
- CORSの対象には`api/*`・`sanctum/csrf-cookie`に加え、`login`・`register`・`logout`も含まれています。登録・ログイン画面はCSRFトークンとCookieを送信して認証APIに接続します。

### 既存環境を更新する場合

今回追加された復習検索用インデックス・`quiz_type`・問題ブックマーク用テーブル・クイズ出題対象の中間テーブルを反映するため、既存の環境変数とDBを保持したままマイグレーションを実行します。

```bash
# Docker環境（リポジトリのルートで実行）
docker compose exec backend php artisan migrate

# ローカル環境（上の代わりに実行）
cd backend
php artisan migrate
```

## デモ用学習データ

上の初回セットアップで、LearningContentSeederにより1コース・6レッスン・30問が登録されます。ここで再実行する必要はありません。内訳は以下のとおりです。

- コース：1件（Daily English）
- ユニット：2件
- レッスン：6件
- 問題：30問
- 選択肢：120件（各問題4択・正解1件）

Seederは再実行しても同じ教材が重複しないようにしています。
既存の教材内容の更新は行いません。

## API一覧

APIルートは`backend/routes/api.php`、登録・ログイン・ログアウトは`backend/routes/web.php`で定義しています。

### 学習コンテンツ・単問採点（ログイン不要）

| Method | Endpoint | 内容 |
| --- | --- | --- |
| GET | `/api/courses` | コース一覧 |
| GET | `/api/courses/{course}` | コース詳細 |
| GET | `/api/courses/{course}/units` | コースのユニット・レッスン一覧 |
| GET | `/api/units/{unit}/lessons` | ユニットのレッスン一覧 |
| GET | `/api/lessons/{lesson}/questions` | 問題・選択肢一覧 |
| POST | `/api/questions/{question}/answer` | `answer_id`を受け取り正誤判定（履歴保存なし） |

### 学習履歴・進捗（`auth:sanctum`による認証が必要）

| Method | Endpoint | 内容 |
| --- | --- | --- |
| GET | `/api/user` | 認証中のユーザー |
| POST | `/api/lessons/{lesson}/quiz/start` | クイズ開始・`quiz_result_id`の発行 |
| GET | `/api/lessons/{lesson}/quiz/active` | 進行中の通常クイズのIDを取得 |
| GET | `/api/quiz-results/{quizResult}/questions` | セッションに保存された出題問題・選択肢を取得 |
| GET | `/api/quiz-results/{quizResult}/session` | 途中再開用の進行状況・回答履歴を取得 |
| POST | `/api/quiz-results/{quizResult}/answers` | `question_id`・`answer_id`を受け取り回答を保存 |
| POST | `/api/quiz-results/{quizResult}/finish` | クイズ完了・採点・XP付与 |
| GET | `/api/quiz-results/{quizResult}` | 本人の完了済み結果・回答履歴・正解・解説・次レッスンの取得 |
| GET | `/api/progress` | 基本統計・コース別進捗・7日間の学習活動・連続学習日数（任意の`timezone`に対応） |

### 復習・ブックマーク（`auth:sanctum`による認証が必要）

| Method | Endpoint | 内容 |
| --- | --- | --- |
| GET | `/api/reviews/questions` | 完了済みクイズ内の最新回答が不正解の問題を`wrong_answers`で返す |
| POST | `/api/reviews/lessons/{lesson}/start` | `type`（`all`・`mistakes`・`bookmarks`）で復習対象を選び、セッションを開始 |
| GET | `/api/reviews/lessons` | 誤答とブックマークの重複を除き、全体集計`summary`とレッスン別の件数・問題IDを`lessons`で返す |
| GET | `/api/bookmarks/questions` | 本人のブックマーク一覧を`bookmarks`で返す |
| POST | `/api/questions/{question}/bookmark` | 問題をブックマーク（新規201・登録済み200） |
| DELETE | `/api/questions/{question}/bookmark` | 本人のブックマークを解除（未登録でも200） |

復習開始時に対象問題をセッションへ保存します。復習クイズも共通の問題取得・セッション取得・回答保存・完了・結果取得APIを使用します。

### 認証

| Method | Endpoint | 内容 |
| --- | --- | --- |
| GET | `/sanctum/csrf-cookie` | CSRF Cookieの取得 |
| POST | `/register` | ユーザー登録（`name`・`email`・`password`・`password_confirmation`） |
| POST | `/login` | ログイン（`email`・`password`） |
| POST | `/logout` | ログアウト（認証が必要） |

セッション認証でPOSTする場合は、CookieとCSRFトークンを送信します。JSONレスポンスを受け取るため、`Accept: application/json`を指定してください。ユーザー登録後の自動ログイン処理はありません。

## フロントエンドのチェック

```bash
cd frontend
npx tsc --noEmit
npm run lint
npm run build
cd ..
git diff --check
```

VitestとReact Testing LibraryによるAPI単体・コンポーネントテストに加え、PlaywrightによるE2Eテストを実装しています。

## 今後の開発項目

- 中級・上級コースの学習コンテンツを追加する
- E2Eテストの対象ブラウザと検証範囲を拡張する
- コードカバレッジを計測し、未検証の処理を確認する
- GitHub ActionsによるCI/CDを整備する
- 本番環境へのデプロイ

この個人開発を通じて、API設計、リレーショナルデータベース設計、認証・認可、トランザクション、テスト、フロントエンドとの連携を学んでいます。

**Developer:** [yamamoto-666](https://github.com/yamamoto-666)
