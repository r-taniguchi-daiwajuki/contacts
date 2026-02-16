// 連絡先フォームページ (新規追加・編集)
import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Webcam from 'react-webcam';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import { contactsApi, aiApi, imageApi } from '@/lib/api';
import { pdfToImages, imageToBase64, isPdfFile } from '@/lib/pdf-utils';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import {
    ArrowLeft,
    Camera,
    Upload,
    Sparkles,
    Save,
    Loader2,
    X,
    Tag,
    FileText,
    RotateCw
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AIInsights } from '@/types/contact';

// バリデーションスキーマ
const contactSchema = z.object({
    last_name: z.string().optional(),
    first_name: z.string().optional(),
    company_name: z.string().optional(),
    position_name: z.string().optional(),
    email: z.string().email('有効なメールアドレスを入力してください').optional().or(z.literal('')),
    phone_mobile: z.string().optional(),
    phone_work: z.string().optional(),
    fax: z.string().optional(),
    postal_code: z.string().optional(),
    address: z.string().optional(),
    website_url: z.string().url('有効なURLを入力してください').optional().or(z.literal('')),
    memo: z.string().optional(),
});

type ContactFormData = z.infer<typeof contactSchema>;

export function ContactFormPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user } = useAuth();
    const webcamRef = useRef<Webcam>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [imageUrl, setImageUrl] = useState<string>('');
    const [imageBase64, setImageBase64] = useState<string>('');
    const [showCamera, setShowCamera] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    // 複数画像対応（裏表）
    const [frontImage, setFrontImage] = useState<string>(''); // 表面のBase64
    const [backImage, setBackImage] = useState<string>('');   // 裏面のBase64
    const [isCapturingBack, setIsCapturingBack] = useState(false); // 裏面撮影モード
    const [isProcessingPdf, setIsProcessingPdf] = useState(false);
    const [isProcessingImage, setIsProcessingImage] = useState(false); // 自動クロップ処理中
    // 拡張フィールド
    const [tags, setTags] = useState<string[]>([]);
    const [aiInsights, setAiInsights] = useState<AIInsights | null>(null);
    const [rawContent, setRawContent] = useState<string>('');

    const isEditMode = !!id;

    // フォーム設定
    const form = useForm<ContactFormData>({
        resolver: zodResolver(contactSchema),
        defaultValues: {
            last_name: '',
            first_name: '',
            company_name: '',
            position_name: '',
            email: '',
            phone_mobile: '',
            phone_work: '',
            fax: '',
            postal_code: '',
            address: '',
            website_url: '',
            memo: '',
        },
    });

    // 編集時: 既存データ取得
    const { data: existingContact, isLoading: isLoadingContact } = useQuery({
        queryKey: ['contact', id],
        queryFn: () => contactsApi.getById(id!),
        enabled: isEditMode,
    });

    // 既存データをフォームに反映
    useEffect(() => {
        if (existingContact) {
            form.reset({
                last_name: existingContact.last_name || '',
                first_name: existingContact.first_name || '',
                company_name: existingContact.company_name || '',
                position_name: existingContact.position_name || '',
                email: existingContact.email || '',
                phone_mobile: existingContact.phone_mobile || '',
                phone_work: existingContact.phone_work || '',
                fax: existingContact.fax || '',
                postal_code: existingContact.postal_code || '',
                address: existingContact.address || '',
                website_url: existingContact.website_url || '',
                memo: existingContact.memo || '',
            });
            setImageUrl(existingContact.image_url);
            setTags(existingContact.tags || []);
            setAiInsights(existingContact.ai_insights || null);
            setRawContent(existingContact.raw_content || '');
        }
    }, [existingContact, form]);

    // 作成ミューテーション
    const createMutation = useMutation({
        mutationFn: contactsApi.create,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['contacts'] });
            navigate('/');
        },
    });

    // 更新ミューテーション
    const updateMutation = useMutation({
        mutationFn: ({ id, data }: { id: string; data: ContactFormData & { image_url?: string } }) =>
            contactsApi.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['contacts'] });
            navigate('/');
        },
    });

    // カメラ撮影
    const captureImage = useCallback(() => {
        const imageSrc = webcamRef.current?.getScreenshot();
        if (imageSrc) {
            setImageBase64(imageSrc.split(',')[1]);
            setImageUrl(imageSrc);
            setShowCamera(false);
        }
    }, []);

    // ファイル選択（画像またはPDF対応）
    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // PDFの場合
        if (isPdfFile(file)) {
            setIsProcessingPdf(true);
            try {
                const images = await pdfToImages(file);
                if (images.length > 0) {
                    setFrontImage(images[0]);
                    setImageBase64(images[0]);
                    setImageUrl(`data:image/jpeg;base64,${images[0]}`);
                }
                if (images.length > 1) {
                    setBackImage(images[1]);
                }
            } catch (error) {
                console.error('PDF読み込みエラー:', error);
            } finally {
                setIsProcessingPdf(false);
            }
        } else {
            // 画像の場合
            try {
                const base64 = await imageToBase64(file);
                if (isCapturingBack) {
                    setBackImage(base64);
                    setIsCapturingBack(false);
                } else {
                    setFrontImage(base64);
                    setImageBase64(base64);
                    setImageUrl(`data:image/jpeg;base64,${base64}`);
                }
            } catch (error) {
                console.error('画像読み込みエラー:', error);
            }
        }
    };

    // Firebase Storageにアップロード
    const uploadImage = async (): Promise<string> => {
        if (!imageBase64 || !user) {
            throw new Error('画像またはユーザー情報がありません');
        }
        if (!storage) {
            throw new Error('Firebase Storageが初期化されていません');
        }

        setIsUploading(true);
        try {
            const blob = await fetch(`data:image/jpeg;base64,${imageBase64}`).then(r => r.blob());
            const fileName = `contacts/${user.uid}/${Date.now()}.jpg`;
            const storageRef = ref(storage, fileName);
            await uploadBytes(storageRef, blob);
            return await getDownloadURL(storageRef);
        } finally {
            setIsUploading(false);
        }
    };

    // AI解析（裏表対応）
    const handleAIAnalyze = async () => {
        if (!frontImage && !imageBase64) return;

        setIsAnalyzing(true);
        try {
            // 複数画像がある場合は統合解析
            const imagesToAnalyze = frontImage || imageBase64;
            let result;
            if (backImage) {
                result = await aiApi.analyzeMultiple([imagesToAnalyze, backImage]);
            } else {
                result = await aiApi.analyze(imagesToAnalyze);
            }
            // 基本情報をフォームに反映
            if (result.last_name) form.setValue('last_name', result.last_name);
            if (result.first_name) form.setValue('first_name', result.first_name);
            if (result.company_name) form.setValue('company_name', result.company_name);
            if (result.position_name) form.setValue('position_name', result.position_name);
            if (result.email) form.setValue('email', result.email);
            if (result.phone_mobile) form.setValue('phone_mobile', result.phone_mobile);
            if (result.phone_work) form.setValue('phone_work', result.phone_work);
            if (result.fax) form.setValue('fax', result.fax);
            if (result.postal_code) form.setValue('postal_code', result.postal_code);
            if (result.address) form.setValue('address', result.address);
            if (result.website_url) form.setValue('website_url', result.website_url);
            // 拡張フィールドを状態に保存
            if (result.tags) setTags(result.tags);
            if (result.ai_insights) setAiInsights(result.ai_insights);
            if (result.raw_content) setRawContent(result.raw_content);
        } catch (error) {
            console.error('AI解析エラー:', error);
        } finally {
            setIsAnalyzing(false);
        }
    };

    // 自動クロップ処理（AI四隅検出→リサイズ）
    const handleAutoProcess = async () => {
        if (!frontImage && !imageBase64) return;

        setIsProcessingImage(true);
        try {
            const imageToProcess = frontImage || imageBase64;
            const result = await imageApi.process(imageToProcess);
            // 処理済み画像で更新
            setFrontImage(result.processedImage);
            setImageBase64(result.processedImage);
            setImageUrl(`data:image/jpeg;base64,${result.processedImage}`);

            // 裏面も処理
            if (backImage) {
                const backResult = await imageApi.process(backImage);
                setBackImage(backResult.processedImage);
            }
        } catch (error) {
            console.error('画像処理エラー:', error);
        } finally {
            setIsProcessingImage(false);
        }
    };

    // PDFダウンロード
    const handlePdfDownload = async () => {
        const images = [frontImage || imageBase64];
        if (backImage) images.push(backImage);
        if (images.filter(Boolean).length === 0) return;

        try {
            const blob = await imageApi.downloadPdf(images.filter(Boolean));
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'business-card.pdf';
            a.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('PDF生成エラー:', error);
        }
    };

    // フォーム送信（PDF生成＆保存）
    const onSubmit = async (data: ContactFormData) => {
        try {
            let finalImageUrl = imageUrl;

            // 新しい画像がある場合はアップロード
            if (imageBase64 && !imageUrl.startsWith('http')) {
                finalImageUrl = await uploadImage();
            }

            if (!finalImageUrl && !frontImage && !imageBase64) {
                alert('画像を追加してください');
                return;
            }

            // 画像からPDFを生成
            let pdfBase64: string | undefined;
            const images = [frontImage || imageBase64].filter(Boolean);
            if (backImage) images.push(backImage);

            if (images.length > 0) {
                try {
                    const pdfResult = await imageApi.generatePdf(images);
                    pdfBase64 = pdfResult.pdf;
                } catch (error) {
                    console.error('PDF生成エラー:', error);
                }
            }

            const contactData = {
                ...data,
                image_url: finalImageUrl || `data:image/jpeg;base64,${frontImage || imageBase64}`,
                tags,
                ai_insights: aiInsights || undefined,
                raw_content: rawContent,
                pdf_data: pdfBase64,
            };

            if (isEditMode && id) {
                await updateMutation.mutateAsync({ id, data: contactData });
            } else {
                await createMutation.mutateAsync(contactData);
            }
        } catch (error) {
            console.error('送信エラー:', error);
            alert('保存に失敗しました: ' + (error instanceof Error ? error.message : '不明なエラー'));
        }
    };

    const isPending = createMutation.isPending || updateMutation.isPending || isUploading;

    if (isEditMode && isLoadingContact) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
            {/* ヘッダー */}
            <header className="sticky top-0 z-50 backdrop-blur-md bg-slate-900/80 border-b border-slate-700">
                <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
                        <ArrowLeft className="h-5 w-5 text-slate-400" />
                    </Button>
                    <h1 className="text-xl font-bold text-white">
                        {isEditMode ? '連絡先を編集' : '新規連絡先'}
                    </h1>
                </div>
            </header>

            {/* メインコンテンツ */}
            <main className="max-w-2xl mx-auto px-4 py-8">
                {/* 画像セクション */}
                <Card className="mb-6 bg-slate-800/50 border-slate-700">
                    <CardHeader>
                        <CardTitle className="text-white">名刺画像</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {showCamera ? (
                            <div className="space-y-4">
                                <Webcam
                                    ref={webcamRef}
                                    audio={false}
                                    screenshotFormat="image/jpeg"
                                    className="w-full rounded-lg"
                                />
                                <div className="flex gap-2">
                                    <Button onClick={captureImage} className="flex-1 bg-purple-600 hover:bg-purple-700">
                                        <Camera className="mr-2 h-4 w-4" />
                                        撮影
                                    </Button>
                                    <Button variant="ghost" onClick={() => setShowCamera(false)}>
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        ) : imageUrl ? (
                            <div className="space-y-4">
                                {/* 表面画像 */}
                                <div className="relative">
                                    <span className="absolute top-2 left-2 bg-purple-600/80 text-white text-xs px-2 py-1 rounded">
                                        表面
                                    </span>
                                    <img
                                        src={imageUrl}
                                        alt="名刺（表面）"
                                        className="w-full rounded-lg border border-slate-600"
                                    />
                                </div>

                                {/* 裏面画像 */}
                                {backImage ? (
                                    <div className="relative">
                                        <span className="absolute top-2 left-2 bg-pink-600/80 text-white text-xs px-2 py-1 rounded">
                                            裏面
                                        </span>
                                        <img
                                            src={`data:image/jpeg;base64,${backImage}`}
                                            alt="名刺（裏面）"
                                            className="w-full rounded-lg border border-slate-600"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="absolute top-2 right-2 text-red-400 hover:text-red-300"
                                            onClick={() => setBackImage('')}
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ) : (
                                    <Button
                                        variant="outline"
                                        onClick={() => {
                                            setIsCapturingBack(true);
                                            fileInputRef.current?.click();
                                        }}
                                        className="w-full border-dashed border-slate-600"
                                    >
                                        <RotateCw className="mr-2 h-4 w-4" />
                                        裏面を追加
                                    </Button>
                                )}

                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        onClick={() => setShowCamera(true)}
                                        className="flex-1 border-slate-600"
                                    >
                                        <Camera className="mr-2 h-4 w-4" />
                                        再撮影
                                    </Button>
                                    <Button
                                        onClick={handleAIAnalyze}
                                        disabled={isAnalyzing || (!imageBase64 && !frontImage)}
                                        className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
                                    >
                                        {isAnalyzing ? (
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        ) : (
                                            <Sparkles className="mr-2 h-4 w-4" />
                                        )}
                                        AI解析{backImage ? '（表裏）' : ''}
                                    </Button>
                                </div>

                                {/* 画像処理オプション */}
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        onClick={handleAutoProcess}
                                        disabled={isProcessingImage || (!imageBase64 && !frontImage)}
                                        className="flex-1 border-slate-600"
                                    >
                                        {isProcessingImage ? (
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        ) : (
                                            <RotateCw className="mr-2 h-4 w-4" />
                                        )}
                                        自動補正
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={handlePdfDownload}
                                        disabled={!imageBase64 && !frontImage}
                                        className="flex-1 border-slate-600"
                                    >
                                        <FileText className="mr-2 h-4 w-4" />
                                        PDF保存
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex gap-4">
                                <Button
                                    variant="outline"
                                    onClick={() => setShowCamera(true)}
                                    className="flex-1 h-24 border-slate-600 border-dashed"
                                >
                                    <div className="flex flex-col items-center">
                                        <Camera className="h-6 w-6 mb-2" />
                                        <span>カメラで撮影</span>
                                    </div>
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="flex-1 h-24 border-slate-600 border-dashed"
                                >
                                    <div className="flex flex-col items-center">
                                        <Upload className="h-6 w-6 mb-2" />
                                        <span>画像 / PDF</span>
                                    </div>
                                </Button>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*,application/pdf"
                                    onChange={handleFileSelect}
                                    className="hidden"
                                />
                            </div>
                        )}
                        {isProcessingPdf && (
                            <div className="flex items-center gap-2 text-purple-400">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>PDF読み込み中...</span>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* フォーム */}
                <Card className="bg-slate-800/50 border-slate-700">
                    <CardHeader>
                        <CardTitle className="text-white">連絡先情報</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Form {...form}>
                            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <FormField
                                        control={form.control}
                                        name="last_name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel className="text-slate-300">姓</FormLabel>
                                                <FormControl>
                                                    <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="first_name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel className="text-slate-300">名</FormLabel>
                                                <FormControl>
                                                    <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>

                                <FormField
                                    control={form.control}
                                    name="company_name"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-slate-300">会社名</FormLabel>
                                            <FormControl>
                                                <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="position_name"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-slate-300">役職</FormLabel>
                                            <FormControl>
                                                <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="email"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-slate-300">メールアドレス</FormLabel>
                                            <FormControl>
                                                <Input {...field} type="email" className="bg-slate-700/50 border-slate-600 text-white" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <div className="grid grid-cols-2 gap-4">
                                    <FormField
                                        control={form.control}
                                        name="phone_mobile"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel className="text-slate-300">携帯電話</FormLabel>
                                                <FormControl>
                                                    <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="phone_work"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel className="text-slate-300">会社電話</FormLabel>
                                                <FormControl>
                                                    <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>

                                <FormField
                                    control={form.control}
                                    name="fax"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-slate-300">FAX</FormLabel>
                                            <FormControl>
                                                <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <div className="grid grid-cols-3 gap-4">
                                    <FormField
                                        control={form.control}
                                        name="postal_code"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel className="text-slate-300">郵便番号</FormLabel>
                                                <FormControl>
                                                    <Input {...field} placeholder="123-4567" className="bg-slate-700/50 border-slate-600 text-white" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <div className="col-span-2">
                                        <FormField
                                            control={form.control}
                                            name="address"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel className="text-slate-300">住所</FormLabel>
                                                    <FormControl>
                                                        <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>
                                </div>

                                <FormField
                                    control={form.control}
                                    name="website_url"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-slate-300">Webサイト</FormLabel>
                                            <FormControl>
                                                <Input {...field} className="bg-slate-700/50 border-slate-600 text-white" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                {/* タグ表示 */}
                                {tags.length > 0 && (
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                                            <Tag className="h-4 w-4" />
                                            AI生成タグ
                                        </label>
                                        <div className="flex flex-wrap gap-2">
                                            {tags.map((tag, index) => (
                                                <Badge
                                                    key={index}
                                                    variant="secondary"
                                                    className="bg-purple-600/30 text-purple-300 border-purple-600/50"
                                                >
                                                    #{tag}
                                                </Badge>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* AI Insights表示 */}
                                {aiInsights && (aiInsights.qualifications?.length || aiInsights.business_type) && (
                                    <div className="space-y-2 p-3 bg-slate-700/30 rounded-lg border border-slate-600/50">
                                        <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                                            <Sparkles className="h-4 w-4 text-yellow-400" />
                                            AI抽出情報
                                        </label>
                                        {aiInsights.business_type && (
                                            <p className="text-sm text-slate-400">
                                                <span className="text-slate-300">事業内容:</span> {aiInsights.business_type}
                                            </p>
                                        )}
                                        {aiInsights.qualifications && aiInsights.qualifications.length > 0 && (
                                            <p className="text-sm text-slate-400">
                                                <span className="text-slate-300">資格:</span> {aiInsights.qualifications.join(', ')}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* メモ */}
                                <FormField
                                    control={form.control}
                                    name="memo"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-slate-300">メモ</FormLabel>
                                            <FormControl>
                                                <textarea
                                                    {...field}
                                                    rows={3}
                                                    placeholder="メモを入力..."
                                                    className="w-full bg-slate-700/50 border border-slate-600 text-white rounded-md p-3 resize-none focus:outline-none focus:ring-2 focus:ring-purple-500"
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <Button
                                    type="submit"
                                    disabled={isPending}
                                    className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
                                >
                                    {isPending ? (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                        <Save className="mr-2 h-4 w-4" />
                                    )}
                                    {isEditMode ? '更新' : '保存'}
                                </Button>
                            </form>
                        </Form>
                    </CardContent>
                </Card>
            </main>
        </div>
    );
}
