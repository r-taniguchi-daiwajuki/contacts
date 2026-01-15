// 画像処理サービス - 名刺の自動クロップ、リサイズ、PDF化
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { VertexAI, GenerativeModel } from '@google-cloud/vertexai';
import dotenv from 'dotenv';

dotenv.config();

// 名刺の標準サイズ (91mm x 55mm @ 300dpi)
const CARD_WIDTH = 1075;  // 91mm
const CARD_HEIGHT = 650;  // 55mm

// Vertex AI初期化
let model: GenerativeModel | null = null;

function getModel(): GenerativeModel | null {
    if (model) return model;

    const projectId = process.env.VERTEX_AI_PROJECT_ID;
    const location = process.env.VERTEX_AI_LOCATION || 'us-central1';

    if (!projectId) return null;

    try {
        const vertexAI = new VertexAI({ project: projectId, location });
        model = vertexAI.getGenerativeModel({ model: 'gemini-2.0-flash-001' });
        return model;
    } catch {
        return null;
    }
}

// 四隅の座標を定義する型
export interface CornerCoordinates {
    topLeft: { x: number; y: number };
    topRight: { x: number; y: number };
    bottomLeft: { x: number; y: number };
    bottomRight: { x: number; y: number };
}

// 画像のメタデータを定義
export interface ImageMetadata {
    width: number;
    height: number;
}

/**
 * Vertex AIに名刺の四隅座標を問い合わせる
 */
export async function detectCardCorners(imageBase64: string): Promise<CornerCoordinates | null> {
    const aiModel = getModel();
    if (!aiModel) return null;

    try {
        const prompt = `
この画像には名刺が写っています。
名刺の四隅の座標を検出してください。
画像の左上を原点(0,0)として、ピクセル単位で座標を返してください。

以下のJSON形式のみで返してください：
{
  "topLeft": {"x": 数値, "y": 数値},
  "topRight": {"x": 数値, "y": 数値},
  "bottomLeft": {"x": 数値, "y": 数値},
  "bottomRight": {"x": 数値, "y": 数値}
}

名刺が見つからない場合は null を返してください。
JSONのみを返してください。説明は不要です。
`;

        const result = await aiModel.generateContent({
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

        // nullチェック
        if (text.trim().toLowerCase() === 'null') return null;

        // JSON抽出
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) return null;

        return JSON.parse(jsonMatch[0]) as CornerCoordinates;
    } catch (error) {
        console.error('四隅検出エラー:', error);
        return null;
    }
}

/**
 * 画像を名刺サイズにリサイズ（シンプルなリサイズ）
 */
export async function resizeToCardSize(imageBuffer: Buffer): Promise<Buffer> {
    return sharp(imageBuffer)
        .rotate() // Exif情報に基づいて回転
        .resize(CARD_WIDTH, CARD_HEIGHT, {
            fit: 'cover',
            position: 'center',
        })
        .jpeg({ quality: 90 })
        .toBuffer();
}

/**
 * 座標を使って画像をクロップしてリサイズ
 */
export async function cropAndResize(
    imageBuffer: Buffer,
    corners: CornerCoordinates
): Promise<Buffer> {
    // 座標から矩形領域を計算
    const left = Math.min(corners.topLeft.x, corners.bottomLeft.x);
    const top = Math.min(corners.topLeft.y, corners.topRight.y);
    const right = Math.max(corners.topRight.x, corners.bottomRight.x);
    const bottom = Math.max(corners.bottomLeft.y, corners.bottomRight.y);

    const width = Math.round(right - left);
    const height = Math.round(bottom - top);

    // クロップ＆リサイズ
    return sharp(imageBuffer)
        .extract({
            left: Math.round(left),
            top: Math.round(top),
            width: Math.max(width, 1),
            height: Math.max(height, 1),
        })
        .resize(CARD_WIDTH, CARD_HEIGHT, {
            fit: 'fill', // アスペクト比を無視して引き伸ばす
        })
        .jpeg({ quality: 90 })
        .toBuffer();
}

/**
 * Base64画像をバッファに変換
 */
export function base64ToBuffer(base64: string): Buffer {
    return Buffer.from(base64, 'base64');
}

/**
 * バッファをBase64に変換
 */
export function bufferToBase64(buffer: Buffer): string {
    return buffer.toString('base64');
}

/**
 * 複数の画像から1つのPDFを生成
 */
export async function createBusinessCardPdf(imageBuffers: Buffer[]): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create();

    for (const imgBuffer of imageBuffers) {
        // 画像を名刺サイズに統一
        const processedBuffer = await resizeToCardSize(imgBuffer);

        // PDFに画像を埋め込む
        const jpgImage = await pdfDoc.embedJpg(processedBuffer);

        // ページを追加
        const page = pdfDoc.addPage([jpgImage.width, jpgImage.height]);

        // 画像を描画
        page.drawImage(jpgImage, {
            x: 0,
            y: 0,
            width: jpgImage.width,
            height: jpgImage.height,
        });
    }

    // PDFをバッファとして出力
    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
}

/**
 * 画像を処理して統一形式に変換
 * 1. AI で四隅検出
 * 2. クロップ（または単純リサイズ）
 * 3. 標準サイズに統一
 */
export async function processBusinessCardImage(imageBase64: string): Promise<{
    processedImage: string;
    corners: CornerCoordinates | null;
    metadata: ImageMetadata;
}> {
    const inputBuffer = base64ToBuffer(imageBase64);

    // 元画像のメタデータ取得
    const metadata = await sharp(inputBuffer).metadata();

    // AI で四隅検出を試みる
    const corners = await detectCardCorners(imageBase64);

    let processedBuffer: Buffer;

    if (corners) {
        // 四隅が検出された場合はクロップ＆リサイズ
        try {
            processedBuffer = await cropAndResize(inputBuffer, corners);
        } catch {
            // クロップに失敗した場合は単純リサイズ
            processedBuffer = await resizeToCardSize(inputBuffer);
        }
    } else {
        // 四隅が検出されなかった場合は単純リサイズ
        processedBuffer = await resizeToCardSize(inputBuffer);
    }

    return {
        processedImage: bufferToBase64(processedBuffer),
        corners,
        metadata: {
            width: metadata.width || 0,
            height: metadata.height || 0,
        },
    };
}
