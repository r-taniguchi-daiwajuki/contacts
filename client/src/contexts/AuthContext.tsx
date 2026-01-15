// 認証コンテキスト
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
    onAuthStateChanged,
    signInWithPopup,
    signOut as firebaseSignOut,
    type User
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    isFirebaseConfigured: boolean;
    signInWithGoogle: () => Promise<void>;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // Firebase設定が有効かどうか
    const isFirebaseConfigured = !!auth;

    useEffect(() => {
        if (!auth) {
            // Firebase未設定の場合はローディング終了
            setLoading(false);
            return;
        }

        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setUser(user);
            setLoading(false);
        });
        return unsubscribe;
    }, []);

    // Googleログイン
    const signInWithGoogle = async () => {
        if (!auth || !googleProvider) {
            console.error('Firebase Auth が設定されていません');
            return;
        }
        try {
            await signInWithPopup(auth, googleProvider);
        } catch (error) {
            console.error('ログインエラー:', error);
            throw error;
        }
    };

    // ログアウト
    const signOut = async () => {
        if (!auth) {
            console.error('Firebase Auth が設定されていません');
            return;
        }
        try {
            await firebaseSignOut(auth);
        } catch (error) {
            console.error('ログアウトエラー:', error);
            throw error;
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, isFirebaseConfigured, signInWithGoogle, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
