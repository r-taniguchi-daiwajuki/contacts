// Contact型定義 (サーバーと共有)
export interface Contact {
    id: string;
    user_id: string;
    last_name: string | null;
    first_name: string | null;
    company_name: string | null;
    position_name: string | null;
    email: string | null;
    phone_mobile: string | null;
    phone_work: string | null;
    fax: string | null;
    postal_code: string | null;  // 郵便番号
    address: string | null;
    website_url: string | null;
    image_url: string;
    // 拡張フィールド
    memo: string | null;
    ai_insights: AIInsights | null;
    tags: string[];
    raw_content: string | null;
    created_at: Date;
}

// AI解析結果（JSONB用）
export interface AIInsights {
    qualifications?: string[];      // 資格
    business_type?: string;         // 事業内容
    social_links?: {                // SNSリンク
        twitter?: string;
        linkedin?: string;
        facebook?: string;
    };
    additional_info?: string[];     // その他抽出情報
}

// 作成用DTO
export interface CreateContactDTO {
    last_name?: string;
    first_name?: string;
    company_name?: string;
    position_name?: string;
    email?: string;
    phone_mobile?: string;
    phone_work?: string;
    fax?: string;
    postal_code?: string;
    address?: string;
    website_url?: string;
    image_url: string;
    memo?: string;
    ai_insights?: AIInsights;
    tags?: string[];
    raw_content?: string;
    pdf_data?: string; // Base64エンコードされたPDF
}

// 更新用DTO
export interface UpdateContactDTO extends Partial<CreateContactDTO> { }

// AI解析結果
export interface AIAnalysisResult {
    last_name?: string;
    first_name?: string;
    company_name?: string;
    position_name?: string;
    email?: string;
    phone_mobile?: string;
    phone_work?: string;
    fax?: string;
    postal_code?: string;
    address?: string;
    website_url?: string;
    // 拡張フィールド
    ai_insights?: AIInsights;
    tags?: string[];
    raw_content?: string;
}
