// 連絡先APIルート
import { Router, Request, Response } from 'express';
import { pool } from '../db.js';
import { Contact, CreateContactDTO, UpdateContactDTO } from '../types.js';

const router = Router();

// 全連絡先取得 (ユーザーID別)
router.get('/', async (req: Request, res: Response) => {
    try {
        const userId = req.headers['x-user-id'] as string;
        if (!userId) {
            return res.status(401).json({ error: '認証が必要です' });
        }

        const result = await pool.query<Contact>(
            'SELECT * FROM contacts WHERE user_id = $1 ORDER BY created_at DESC',
            [userId]
        );

        res.json(result.rows);
    } catch (error) {
        console.error('連絡先取得エラー:', error);
        res.status(500).json({ error: '連絡先の取得に失敗しました' });
    }
});

// 単一連絡先取得
router.get('/:id', async (req: Request, res: Response) => {
    try {
        const userId = req.headers['x-user-id'] as string;
        const { id } = req.params;

        if (!userId) {
            return res.status(401).json({ error: '認証が必要です' });
        }

        const result = await pool.query<Contact>(
            'SELECT * FROM contacts WHERE id = $1 AND user_id = $2',
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '連絡先が見つかりません' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('連絡先取得エラー:', error);
        res.status(500).json({ error: '連絡先の取得に失敗しました' });
    }
});

// 連絡先作成
router.post('/', async (req: Request, res: Response) => {
    try {
        const userId = req.headers['x-user-id'] as string;
        if (!userId) {
            return res.status(401).json({ error: '認証が必要です' });
        }

        const data: CreateContactDTO = req.body;

        if (!data.image_url) {
            return res.status(400).json({ error: '画像URLは必須です' });
        }

        const result = await pool.query<Contact>(
            `INSERT INTO contacts (
        user_id, last_name, first_name, company_name, position_name,
        email, phone_mobile, phone_work, fax, postal_code, address, website_url, image_url,
        memo, ai_insights, tags, raw_content, pdf_data
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING *`,
            [
                userId,
                data.last_name || null,
                data.first_name || null,
                data.company_name || null,
                data.position_name || null,
                data.email || null,
                data.phone_mobile || null,
                data.phone_work || null,
                data.fax || null,
                data.postal_code || null,
                data.address || null,
                data.website_url || null,
                data.image_url,
                data.memo || null,
                data.ai_insights ? JSON.stringify(data.ai_insights) : null,
                data.tags || [],
                data.raw_content || null,
                data.pdf_data ? Buffer.from(data.pdf_data, 'base64') : null,
            ]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('連絡先作成エラー:', error);
        res.status(500).json({ error: '連絡先の作成に失敗しました' });
    }
});

// 連絡先更新
router.put('/:id', async (req: Request, res: Response) => {
    try {
        const userId = req.headers['x-user-id'] as string;
        const { id } = req.params;

        if (!userId) {
            return res.status(401).json({ error: '認証が必要です' });
        }

        const data: UpdateContactDTO = req.body;

        // 既存確認
        const existing = await pool.query<Contact>(
            'SELECT * FROM contacts WHERE id = $1 AND user_id = $2',
            [id, userId]
        );

        if (existing.rows.length === 0) {
            return res.status(404).json({ error: '連絡先が見つかりません' });
        }

        const result = await pool.query<Contact>(
            `UPDATE contacts SET
        last_name = COALESCE($1, last_name),
        first_name = COALESCE($2, first_name),
        company_name = COALESCE($3, company_name),
        position_name = COALESCE($4, position_name),
        email = COALESCE($5, email),
        phone_mobile = COALESCE($6, phone_mobile),
        phone_work = COALESCE($7, phone_work),
        fax = COALESCE($8, fax),
        postal_code = COALESCE($9, postal_code),
        address = COALESCE($10, address),
        website_url = COALESCE($11, website_url),
        image_url = COALESCE($12, image_url),
        memo = COALESCE($13, memo),
        ai_insights = COALESCE($14, ai_insights),
        tags = COALESCE($15, tags),
        raw_content = COALESCE($16, raw_content),
        pdf_data = COALESCE($17, pdf_data)
      WHERE id = $18 AND user_id = $19
      RETURNING *`,
            [
                data.last_name,
                data.first_name,
                data.company_name,
                data.position_name,
                data.email,
                data.phone_mobile,
                data.phone_work,
                data.fax,
                data.postal_code,
                data.address,
                data.website_url,
                data.image_url,
                data.memo,
                data.ai_insights ? JSON.stringify(data.ai_insights) : null,
                data.tags,
                data.raw_content,
                data.pdf_data ? Buffer.from(data.pdf_data, 'base64') : null,
                id,
                userId,
            ]
        );

        res.json(result.rows[0]);
    } catch (error) {
        console.error('連絡先更新エラー:', error);
        res.status(500).json({ error: '連絡先の更新に失敗しました' });
    }
});

// 連絡先削除
router.delete('/:id', async (req: Request, res: Response) => {
    try {
        const userId = req.headers['x-user-id'] as string;
        const { id } = req.params;

        if (!userId) {
            return res.status(401).json({ error: '認証が必要です' });
        }

        const result = await pool.query(
            'DELETE FROM contacts WHERE id = $1 AND user_id = $2 RETURNING id',
            [id, userId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: '連絡先が見つかりません' });
        }

        res.json({ message: '連絡先を削除しました' });
    } catch (error) {
        console.error('連絡先削除エラー:', error);
        res.status(500).json({ error: '連絡先の削除に失敗しました' });
    }
});

export default router;
