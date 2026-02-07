// Vertex AI テストスクリプト
import { VertexAI } from '@google-cloud/vertexai';
import * as fs from 'fs';
import * as path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const projectId = process.env.VERTEX_AI_PROJECT_ID || 'integratedconstructionplatform';
const location = process.env.VERTEX_AI_LOCATION || 'us-central1';

console.log('=== Vertex AI テスト ===');
console.log('Project ID:', projectId);
console.log('Location:', location);

async function testVertexAI() {
    try {
        // 画像ファイル読み込み (環境変数またはデフォルトパス)
        const imagePath = process.env.TEST_IMAGE_PATH || path.join(__dirname, '../test-card.jpg');

        if (!fs.existsSync(imagePath)) {
            console.error(`❌ テスト用画像が見つかりません: ${imagePath}`);
            console.log('TEST_IMAGE_PATH 環境変数を設定するか、server/test-card.jpg を配置してください。');
            return;
        }

        const imageBuffer = fs.readFileSync(imagePath);
        const imageBase64 = imageBuffer.toString('base64');
        console.log('画像読み込み成功:', imagePath);
        console.log('Base64 長さ:', imageBase64.length);

        // Vertex AI 初期化
        console.log('\nVertex AI 初期化中...');
        const vertexAI = new VertexAI({ project: projectId, location });

        // モデル取得を試す
        const modelNames = [
            'gemini-2.0-flash-001',
            'gemini-1.5-flash',
            'gemini-1.5-pro',
            'gemini-pro-vision',
        ];

        for (const modelName of modelNames) {
            console.log(`\n--- モデル: ${modelName} をテスト中 ---`);
            try {
                const model = vertexAI.getGenerativeModel({ model: modelName });

                const prompt = `
この名刺画像から情報を抽出してください。
JSON形式で以下のフィールドを返してください：
- last_name: 姓
- first_name: 名
- company_name: 会社名
- position_name: 役職
- email: メールアドレス
- phone_mobile: 携帯電話番号
- phone_work: 会社電話番号
- address: 住所
- website_url: WebサイトURL

抽出できない項目はnullとしてください。
JSONのみを返してください。
`;

                const result = await model.generateContent({
                    contents: [
                        {
                            role: 'user',
                            parts: [
                                { text: prompt },
                                {
                                    inlineData: {
                                        mimeType: 'image/jpeg',
                                        data: imageBase64,
                                    },
                                },
                            ],
                        },
                    ],
                });

                const response = result.response;
                const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
                console.log('✅ 成功! モデル:', modelName);
                console.log('結果:', text.slice(0, 500));
                return; // 成功したら終了
            } catch (error: any) {
                console.log('❌ エラー:', error.message?.slice(0, 100));
            }
        }
    } catch (error) {
        console.error('テスト失敗:', error);
    }
}

testVertexAI();
