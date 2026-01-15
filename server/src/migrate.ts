// データベースマイグレーションスクリプト
import { pool } from './db.js';

async function migrate() {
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
        await pool.query(addColumnsSQL);
        console.log('✅ マイグレーション完了');
    } catch (error) {
        console.error('❌ マイグレーションエラー:', error);
    } finally {
        await pool.end();
        process.exit(0);
    }
}

migrate();
