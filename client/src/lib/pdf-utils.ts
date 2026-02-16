// PDF読み込みユーティリティ
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

// PDF.js ワーカー設定 (動的インポートでViteに対応)
GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString();

/**
 * PDFファイルを各ページの画像(Base64)に変換
 * @param file PDFファイル
 * @returns Base64画像の配列
 */
export async function pdfToImages(file: File): Promise<string[]> {
    try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await getDocument({ data: arrayBuffer }).promise;
        const images: string[] = [];

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 2.0 }); // 高解像度

            // Canvas作成
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            if (!context) continue;

            canvas.width = viewport.width;
            canvas.height = viewport.height;

            await page.render({
                canvasContext: context,
                viewport: viewport,
                canvas: canvas,
            }).promise;

            // Base64に変換（ data:image/jpeg;base64, プレフィックスを除去）
            const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
            const base64 = dataUrl.split(',')[1];
            images.push(base64);
        }

        return images;
    } catch (error) {
        console.error('PDF読み込みエラー:', error);
        throw error;
    }
}

/**
 * 画像ファイルをBase64に変換
 * @param file 画像ファイル
 * @returns Base64文字列
 */
export function imageToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result as string;
            // data:image/jpeg;base64, プレフィックスを除去
            const base64 = result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/**
 * ファイルがPDFかどうかを判定
 */
export function isPdfFile(file: File): boolean {
    return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}
