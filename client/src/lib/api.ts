// APIクライアント
import { auth } from './firebase';
import type { Contact, CreateContactDTO, UpdateContactDTO, AIAnalysisResult } from '@/types/contact';

const API_BASE = '/api';

// 四隅座標の型
export interface CornerCoordinates {
    topLeft: { x: number; y: number };
    topRight: { x: number; y: number };
    bottomLeft: { x: number; y: number };
    bottomRight: { x: number; y: number };
}

// 画像処理結果の型
export interface ProcessImageResult {
    processedImage: string;
    corners: CornerCoordinates | null;
    metadata: { width: number; height: number };
}

// 認証ヘッダー取得
async function getAuthHeaders(): Promise<HeadersInit> {
    const user = auth?.currentUser;
    if (!user) {
        throw new Error('認証が必要です');
    }
    return {
        'Content-Type': 'application/json',
        'x-user-id': user.uid,
    };
}

// 連絡先API
export const contactsApi = {
    // 全件取得
    async getAll(): Promise<Contact[]> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/contacts`, { headers });
        if (!res.ok) throw new Error('連絡先の取得に失敗しました');
        return res.json();
    },

    // 単一取得
    async getById(id: string): Promise<Contact> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/contacts/${id}`, { headers });
        if (!res.ok) throw new Error('連絡先の取得に失敗しました');
        return res.json();
    },

    // 作成
    async create(data: CreateContactDTO): Promise<Contact> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/contacts`, {
            method: 'POST',
            headers,
            body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error('連絡先の作成に失敗しました');
        return res.json();
    },

    // 更新
    async update(id: string, data: UpdateContactDTO): Promise<Contact> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/contacts/${id}`, {
            method: 'PUT',
            headers,
            body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error('連絡先の更新に失敗しました');
        return res.json();
    },

    // 削除
    async delete(id: string): Promise<void> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/contacts/${id}`, {
            method: 'DELETE',
            headers,
        });
        if (!res.ok) throw new Error('連絡先の削除に失敗しました');
    },
};

// AI API
export const aiApi = {
    // 名刺解析（単一画像）
    async analyze(imageBase64: string): Promise<AIAnalysisResult> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/ai/analyze`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ imageBase64 }),
        });
        if (!res.ok) throw new Error('名刺の解析に失敗しました');
        return res.json();
    },

    // 名刺解析（複数画像 - 裏表対応）
    async analyzeMultiple(images: string[]): Promise<AIAnalysisResult> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/ai/analyze`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ images }),
        });
        if (!res.ok) throw new Error('名刺の解析に失敗しました');
        return res.json();
    },
};

// 画像処理 API
export const imageApi = {
    // 自動クロップ＆リサイズ（AI四隅検出付き）
    async process(imageBase64: string): Promise<ProcessImageResult> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/image/process`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ imageBase64 }),
        });
        if (!res.ok) throw new Error('画像の処理に失敗しました');
        return res.json();
    },

    // 手動クロップ
    async crop(imageBase64: string, corners: CornerCoordinates): Promise<{ processedImage: string }> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/image/crop`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ imageBase64, corners }),
        });
        if (!res.ok) throw new Error('画像のクロップに失敗しました');
        return res.json();
    },

    // 単純リサイズ
    async resize(imageBase64: string): Promise<{ processedImage: string }> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/image/resize`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ imageBase64 }),
        });
        if (!res.ok) throw new Error('画像のリサイズに失敗しました');
        return res.json();
    },

    // PDF生成（Base64で返す）
    async generatePdf(images: string[]): Promise<{ pdf: string }> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/image/pdf-base64`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ images }),
        });
        if (!res.ok) throw new Error('PDFの生成に失敗しました');
        return res.json();
    },

    // PDF生成（ダウンロード）
    async downloadPdf(images: string[]): Promise<Blob> {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE}/image/pdf`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ images }),
        });
        if (!res.ok) throw new Error('PDFの生成に失敗しました');
        return res.blob();
    },
};
