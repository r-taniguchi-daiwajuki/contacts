// ログインページ
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CreditCard, LogIn, AlertTriangle } from 'lucide-react';

export function LoginPage() {
    const { signInWithGoogle, isFirebaseConfigured } = useAuth();

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
            <Card className="w-[400px] shadow-2xl border-slate-700 bg-slate-800/50 backdrop-blur-sm">
                <CardHeader className="text-center">
                    <div className="mx-auto mb-4 w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center">
                        <CreditCard className="w-8 h-8 text-white" />
                    </div>
                    <CardTitle className="text-2xl font-bold text-white">Contacts</CardTitle>
                    <CardDescription className="text-slate-400">
                        名刺管理アプリケーション
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {!isFirebaseConfigured && (
                        <div className="p-3 bg-yellow-900/30 border border-yellow-700 rounded-lg flex items-start gap-2">
                            <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-yellow-400">
                                Firebase設定が見つかりません。<br />
                                <code className="text-xs">.env</code> ファイルを作成してください。
                            </p>
                        </div>
                    )}
                    <Button
                        onClick={signInWithGoogle}
                        disabled={!isFirebaseConfigured}
                        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white disabled:opacity-50"
                        size="lg"
                    >
                        <LogIn className="mr-2 h-5 w-5" />
                        Googleでログイン
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
