# Contacts - 名刺管理アプリケーション

## 概要
React + Node.js (Express) + PostgreSQL + Vertex AI を使用した名刺管理アプリケーションです。

## 技術スタック
### フロントエンド
- React (Vite)
- Tailwind CSS
- shadcn/ui
- React Query
- React Hook Form + Zod
- React Webcam
- Lucide React

### バックエンド
- Node.js (Express)
- PostgreSQL (Cloud SQL)
- Vertex AI (Gemini 1.5 Flash)
- Firebase Auth / Storage

## セットアップ

### 1. 依存関係のインストール
```bash
# クライアント
cd client
npm install

# サーバー
cd ../server
npm install
```

### 2. 環境変数の設定

#### クライアント (.env)
```
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

#### サーバー (.env)
```
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_NAME=contacts
DB_USER=postgres
DB_PASSWORD=your_password
GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json
VERTEX_AI_PROJECT_ID=your-project-id
VERTEX_AI_LOCATION=asia-northeast1
```

### 3. データベースのセットアップ
```sql
-- server/src/schema.sql を実行
CREATE TABLE IF NOT EXISTS contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  last_name VARCHAR(100),
  first_name VARCHAR(100),
  company_name VARCHAR(255),
  position_name VARCHAR(255),
  email VARCHAR(255),
  phone_mobile VARCHAR(50),
  phone_work VARCHAR(50),
  address TEXT,
  website_url TEXT,
  image_url TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### 4. 開発サーバーの起動
```bash
# ターミナル1: サーバー
cd server
npm run dev

# ターミナル2: クライアント
cd client
npm run dev
```

## 機能
- Googleアカウントでのログイン
- 名刺の撮影 / ファイルアップロード
- Vertex AI による名刺のAI解析
- 連絡先のCRUD操作
- 連絡先の検索

## ライセンス
MIT
