// Vertex AI 名刺解析APIルート
import { Router, Request, Response } from 'express';
import { VertexAI, GenerativeModel, Part } from '@google-cloud/vertexai';
import { AIAnalysisResult } from '../types.js';
import dotenv from 'dotenv';

dotenv.config();

const router = Router();

// Vertex AI遅延初期化
let model: GenerativeModel | null = null;

function getModel(): GenerativeModel | null {
    if (model) return model;

    const projectId = process.env.VERTEX_AI_PROJECT_ID;
    const location = process.env.VERTEX_AI_LOCATION || 'us-central1';

    if (!projectId) {
        console.warn('⚠️ VERTEX_AI_PROJECT_ID が設定されていません。AI機能は無効です。');
        return null;
    }

    try {
        const vertexAI = new VertexAI({ project: projectId, location });
        model = vertexAI.getGenerativeModel({ model: 'gemini-2.0-flash-001' });
        return model;
    } catch (error) {
        console.error('Vertex AI初期化エラー:', error);
        return null;
    }
}

// 名刺画像解析（複数画像対応 - 裏表対応）
router.post('/analyze', async (req: Request, res: Response) => {
    try {
        const aiModel = getModel();
        if (!aiModel) {
            return res.status(503).json({ error: 'AI機能が設定されていません' });
        }

        // 単一画像または複数画像を受け付ける
        const { imageBase64, images } = req.body;
        const imageList: string[] = images || (imageBase64 ? [imageBase64] : []);

        if (imageList.length === 0) {
            return res.status(400).json({ error: '画像データが必要です' });
        }

        // 複数画像対応のプロンプト
        const isFrontBack = imageList.length > 1;
        const prompt = `
以下の${isFrontBack ? '名刺画像（表面と裏面）' : '名刺画像'}から情報を抽出してください。
${isFrontBack ? '複数の画像を統合して、すべての情報を抽出してください。' : ''}

JSON形式で以下のフィールドを返してください：

## 基本情報
- last_name: 姓
- first_name: 名
- company_name: 会社名
- position_name: 役職
- email: メールアドレス
- phone_mobile: 携帯電話番号
- phone_work: 会社電話番号
- fax: FAX番号
- postal_code: 郵便番号（例: 123-4567）
- address: 住所（郵便番号は含めない）
- website_url: WebサイトURL

## 拡張情報
- raw_content: 名刺に記載されている全てのテキスト（改行区切り）
- tags: この人物に関連するタグの配列（例: ["建設業", "代表取締役", "設備工事"]）。業種、役職レベル、専門分野などから推測
- ai_insights: 以下の構造を持つオブジェクト
  - qualifications: 資格の配列（例: ["一級建築士", "宅地建物取引士"]）
  - business_type: 事業内容（例: "給排水衛生設備・空調設備の設計施工"）
  - social_links: SNSリンク（twitter, linkedin, facebook）
  - additional_info: その他の抽出情報の配列

抽出できない項目はnullとしてください。
JSONのみを返してください。説明は不要です。
`;

        // 画像パーツを構築
        const imageParts: Part[] = imageList.map(base64 => ({
            inlineData: {
                mimeType: 'image/jpeg',
                data: base64,
            },
        }));

        const result = await aiModel.generateContent({
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: prompt },
                        ...imageParts,
                    ],
                },
            ],
        });

        const response = result.response;
        const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

        // JSON抽出
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            return res.status(500).json({ error: '解析結果の形式が不正です' });
        }

        const analysisResult: AIAnalysisResult = JSON.parse(jsonMatch[0]);
        res.json(analysisResult);
    } catch (error) {
        console.error('名刺解析エラー:', error);
        res.status(500).json({ error: '名刺の解析に失敗しました' });
    }
});

export default router;
