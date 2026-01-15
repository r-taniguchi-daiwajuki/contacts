// Express サーバーエントリーポイント
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { testConnection, initializeSchema } from './db.js';
import contactsRouter from './routes/contacts.js';
import aiRouter from './routes/ai.js';
import imageRouter from './routes/image.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// ミドルウェア
app.use(cors({
    origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'],
    credentials: true,
}));
app.use(express.json({ limit: '50mb' })); // 画像処理用にさらに制限を緩和

// ヘルスチェック
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// APIルート
app.use('/api/contacts', contactsRouter);
app.use('/api/ai', aiRouter);
app.use('/api/image', imageRouter);

// サーバー起動
async function startServer() {
    // データベース接続テスト
    const dbConnected = await testConnection();
    if (dbConnected) {
        // スキーマ初期化
        await initializeSchema();
    } else {
        console.warn('⚠️ データベース接続に失敗しました。モックモードで起動します。');
    }

    app.listen(PORT, () => {
        console.log(`🚀 サーバー起動: http://localhost:${PORT}`);
    });
}

startServer();
