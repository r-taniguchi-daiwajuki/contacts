-- 名刺連絡先テーブル
CREATE TABLE IF NOT EXISTS contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL, -- Firebase UID
  last_name VARCHAR(100),
  first_name VARCHAR(100),
  company_name VARCHAR(255),
  position_name VARCHAR(255),
  email VARCHAR(255),
  phone_mobile VARCHAR(50),
  phone_work VARCHAR(50),
  address TEXT,
  website_url TEXT,
  image_url TEXT NOT NULL,       -- 名刺画像のURL
  created_at TIMESTAMP DEFAULT NOW()
);

-- インデックスの作成
CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_created_at ON contacts(created_at DESC);
