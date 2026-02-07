// データベース接続設定
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// SSL設定
const sslConfig = process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: false }
    : false;

// Cloud SQL接続プールの作成
export const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'contacts',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    ssl: sslConfig,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
});

// 接続テスト
export async function testConnection(): Promise<boolean> {
    try {
        const client = await pool.connect();
        console.log('✅ データベース接続成功');
        client.release();
        return true;
    } catch (error) {
        console.error('❌ データベース接続エラー:', error);
        return false;
    }
}

// スキーマ初期化
export async function initializeSchema(): Promise<void> {
    const createTableSQL = `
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
      fax VARCHAR(50),
      postal_code VARCHAR(20),
      address TEXT,
      website_url TEXT,
      image_url TEXT NOT NULL,
      memo TEXT,
      ai_insights JSONB,
      tags TEXT[],
      raw_content TEXT,
      pdf_data BYTEA,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON contacts(user_id);
    CREATE INDEX IF NOT EXISTS idx_contacts_created_at ON contacts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_contacts_tags ON contacts USING GIN(tags);
  `;

    // 既存テーブルに新カラムを追加
    const addColumnsSQL = `
    ALTER TABLE contacts ADD COLUMN IF NOT EXISTS fax VARCHAR(50);
    ALTER TABLE contacts ADD COLUMN IF NOT EXISTS postal_code VARCHAR(20);
    ALTER TABLE contacts ADD COLUMN IF NOT EXISTS memo TEXT;
    ALTER TABLE contacts ADD COLUMN IF NOT EXISTS ai_insights JSONB;
    ALTER TABLE contacts ADD COLUMN IF NOT EXISTS tags TEXT[];
    ALTER TABLE contacts ADD COLUMN IF NOT EXISTS raw_content TEXT;
    ALTER TABLE contacts ADD COLUMN IF NOT EXISTS pdf_data BYTEA;
  `;

    try {
        await pool.query(createTableSQL);
        await pool.query(addColumnsSQL);
        console.log('✅ スキーマ初期化完了');
    } catch (error) {
        console.error('❌ スキーマ初期化エラー:', error);
    }
}
