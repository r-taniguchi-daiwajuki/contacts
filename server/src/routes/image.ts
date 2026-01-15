// 画像処理APIルート
import { Router, Request, Response } from 'express';
import {
    processBusinessCardImage,
    createBusinessCardPdf,
    base64ToBuffer,
    bufferToBase64,
    resizeToCardSize,
    cropAndResize,
    CornerCoordinates,
} from '../services/image-processing.js';

const router = Router();

/**
 * 名刺画像を処理（自動クロップ＆リサイズ）
 * POST /api/image/process
 * Body: { imageBase64: string }
 * Response: { processedImage: string, corners: CornerCoordinates | null, metadata: ImageMetadata }
 */
router.post('/process', async (req: Request, res: Response) => {
    try {
        const { imageBase64 } = req.body;

        if (!imageBase64) {
            return res.status(400).json({ error: '画像データが必要です' });
        }

        const result = await processBusinessCardImage(imageBase64);
        res.json(result);
    } catch (error) {
        console.error('画像処理エラー:', error);
        res.status(500).json({ error: '画像の処理に失敗しました' });
    }
});

/**
 * 手動クロップ座標で画像を処理
 * POST /api/image/crop
 * Body: { imageBase64: string, corners: CornerCoordinates }
 * Response: { processedImage: string }
 */
router.post('/crop', async (req: Request, res: Response) => {
    try {
        const { imageBase64, corners } = req.body as {
            imageBase64: string;
            corners: CornerCoordinates;
        };

        if (!imageBase64 || !corners) {
            return res.status(400).json({ error: '画像データと座標が必要です' });
        }

        const inputBuffer = base64ToBuffer(imageBase64);
        const processedBuffer = await cropAndResize(inputBuffer, corners);

        res.json({
            processedImage: bufferToBase64(processedBuffer),
        });
    } catch (error) {
        console.error('クロップエラー:', error);
        res.status(500).json({ error: '画像のクロップに失敗しました' });
    }
});

/**
 * 画像をリサイズのみ（クロップなし）
 * POST /api/image/resize
 * Body: { imageBase64: string }
 * Response: { processedImage: string }
 */
router.post('/resize', async (req: Request, res: Response) => {
    try {
        const { imageBase64 } = req.body;

        if (!imageBase64) {
            return res.status(400).json({ error: '画像データが必要です' });
        }

        const inputBuffer = base64ToBuffer(imageBase64);
        const processedBuffer = await resizeToCardSize(inputBuffer);

        res.json({
            processedImage: bufferToBase64(processedBuffer),
        });
    } catch (error) {
        console.error('リサイズエラー:', error);
        res.status(500).json({ error: '画像のリサイズに失敗しました' });
    }
});

/**
 * 複数画像からPDFを生成
 * POST /api/image/pdf
 * Body: { images: string[] } (Base64配列)
 * Response: PDF binary with appropriate headers
 */
router.post('/pdf', async (req: Request, res: Response) => {
    try {
        const { images } = req.body as { images: string[] };

        if (!images || images.length === 0) {
            return res.status(400).json({ error: '画像データが必要です' });
        }

        // Base64をバッファに変換してリサイズ
        const processedBuffers: Buffer[] = [];
        for (const img of images) {
            const buffer = base64ToBuffer(img);
            const processed = await resizeToCardSize(buffer);
            processedBuffers.push(processed);
        }

        // PDF生成
        const pdfBuffer = await createBusinessCardPdf(processedBuffers);

        // PDFとして返す
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="business-card.pdf"');
        res.send(pdfBuffer);
    } catch (error) {
        console.error('PDF生成エラー:', error);
        res.status(500).json({ error: 'PDFの生成に失敗しました' });
    }
});

/**
 * 複数画像からPDFを生成（Base64で返す）
 * POST /api/image/pdf-base64
 * Body: { images: string[] }
 * Response: { pdf: string (Base64) }
 */
router.post('/pdf-base64', async (req: Request, res: Response) => {
    try {
        const { images } = req.body as { images: string[] };

        if (!images || images.length === 0) {
            return res.status(400).json({ error: '画像データが必要です' });
        }

        const processedBuffers: Buffer[] = [];
        for (const img of images) {
            const buffer = base64ToBuffer(img);
            const processed = await resizeToCardSize(buffer);
            processedBuffers.push(processed);
        }

        const pdfBuffer = await createBusinessCardPdf(processedBuffers);

        res.json({
            pdf: bufferToBase64(pdfBuffer),
        });
    } catch (error) {
        console.error('PDF生成エラー:', error);
        res.status(500).json({ error: 'PDFの生成に失敗しました' });
    }
});

export default router;
