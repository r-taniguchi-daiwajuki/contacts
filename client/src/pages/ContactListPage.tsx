// 連絡先一覧ページ
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { contactsApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Plus,
    Search,
    MoreVertical,
    Trash2,
    Edit,
    LogOut,
    Building2,
    Mail,
    Phone,
    User
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { Contact } from '@/types/contact';

export function ContactListPage() {
    const { user, signOut } = useAuth();
    const queryClient = useQueryClient();
    const [searchQuery, setSearchQuery] = useState('');
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [contactToDelete, setContactToDelete] = useState<Contact | null>(null);

    // 連絡先取得
    const { data: contacts = [], isLoading } = useQuery({
        queryKey: ['contacts'],
        queryFn: contactsApi.getAll,
    });

    // 削除ミューテーション
    const deleteMutation = useMutation({
        mutationFn: contactsApi.delete,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['contacts'] });
            setDeleteDialogOpen(false);
            setContactToDelete(null);
        },
    });

    // 検索フィルタ（タグも検索対象に含める）+ あいうえお順ソート
    const filteredContacts = contacts
        .filter((contact) => {
            const query = searchQuery.toLowerCase();
            return (
                contact.last_name?.toLowerCase().includes(query) ||
                contact.first_name?.toLowerCase().includes(query) ||
                contact.company_name?.toLowerCase().includes(query) ||
                contact.email?.toLowerCase().includes(query) ||
                contact.tags?.some(tag => tag.toLowerCase().includes(query))
            );
        })
        .sort((a, b) => {
            // 姓でソート（日本語五十音順）
            const aName = (a.last_name || '') + (a.first_name || '');
            const bName = (b.last_name || '') + (b.first_name || '');
            return aName.localeCompare(bName, 'ja');
        });

    // 削除確認
    const handleDeleteClick = (contact: Contact) => {
        setContactToDelete(contact);
        setDeleteDialogOpen(true);
    };

    // 削除実行
    const handleDeleteConfirm = () => {
        if (contactToDelete) {
            deleteMutation.mutate(contactToDelete.id);
        }
    };

    // フルネーム取得
    const getFullName = (contact: Contact) => {
        const name = `${contact.last_name || ''} ${contact.first_name || ''}`.trim();
        return name || '名前未設定';
    };

    // イニシャル取得
    const getInitials = (contact: Contact) => {
        const lastName = contact.last_name || '';
        const firstName = contact.first_name || '';
        return (lastName[0] || firstName[0] || '?').toUpperCase();
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
            {/* ヘッダー */}
            <header className="sticky top-0 z-50 backdrop-blur-md bg-slate-900/80 border-b border-slate-700">
                <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
                    <h1 className="text-2xl font-bold text-white">Contacts</h1>
                    <div className="flex items-center gap-4">
                        <span className="text-slate-400 text-sm">{user?.email}</span>
                        <Button variant="ghost" size="icon" onClick={signOut}>
                            <LogOut className="h-5 w-5 text-slate-400" />
                        </Button>
                    </div>
                </div>
            </header>

            {/* メインコンテンツ */}
            <main className="max-w-6xl mx-auto px-4 py-8">
                {/* 検索 & 追加ボタン */}
                <div className="flex flex-col sm:flex-row gap-4 mb-8">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                        <Input
                            placeholder="名前、会社名、メールで検索..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500"
                        />
                    </div>
                    <Link to="/contacts/new">
                        <Button className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700">
                            <Plus className="mr-2 h-5 w-5" />
                            新規追加
                        </Button>
                    </Link>
                </div>

                {/* ローディング */}
                {isLoading && (
                    <div className="text-center py-12">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto" />
                        <p className="mt-4 text-slate-400">読み込み中...</p>
                    </div>
                )}

                {/* 連絡先なし */}
                {!isLoading && filteredContacts.length === 0 && (
                    <div className="text-center py-12">
                        <User className="h-16 w-16 text-slate-600 mx-auto mb-4" />
                        <p className="text-slate-400">
                            {searchQuery ? '検索結果がありません' : '連絡先がありません'}
                        </p>
                        {!searchQuery && (
                            <Link to="/contacts/new">
                                <Button className="mt-4 bg-gradient-to-r from-purple-600 to-pink-600">
                                    最初の連絡先を追加
                                </Button>
                            </Link>
                        )}
                    </div>
                )}

                {/* 連絡先リスト */}
                <div className="space-y-2">
                    {filteredContacts.map((contact) => (
                        <div
                            key={contact.id}
                            className="bg-slate-800/50 border border-slate-700 hover:border-purple-500 transition-colors rounded-lg p-3 flex items-center gap-4 group"
                        >
                            {/* アバター */}
                            <Avatar className="h-10 w-10 border-2 border-slate-600 flex-shrink-0">
                                <AvatarImage src={contact.image_url} alt={getFullName(contact)} />
                                <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-500 text-white text-sm">
                                    {getInitials(contact)}
                                </AvatarFallback>
                            </Avatar>

                            {/* 名前・役職 */}
                            <div className="flex-shrink-0 w-40">
                                <h3 className="font-semibold text-white text-sm truncate">
                                    {getFullName(contact)}
                                </h3>
                                {contact.position_name && (
                                    <p className="text-xs text-slate-400 truncate">{contact.position_name}</p>
                                )}
                            </div>

                            {/* 会社 */}
                            <div className="flex-shrink-0 w-48 hidden md:block">
                                {contact.company_name && (
                                    <div className="flex items-center gap-2 text-sm text-slate-400">
                                        <Building2 className="h-4 w-4 flex-shrink-0" />
                                        <span className="truncate">{contact.company_name}</span>
                                    </div>
                                )}
                            </div>

                            {/* メール */}
                            <div className="flex-shrink-0 w-48 hidden lg:block">
                                {contact.email && (
                                    <div className="flex items-center gap-2 text-sm text-slate-400">
                                        <Mail className="h-4 w-4 flex-shrink-0" />
                                        <span className="truncate">{contact.email}</span>
                                    </div>
                                )}
                            </div>

                            {/* 電話 */}
                            <div className="flex-shrink-0 w-36 hidden xl:block">
                                {(contact.phone_mobile || contact.phone_work) && (
                                    <div className="flex items-center gap-2 text-sm text-slate-400">
                                        <Phone className="h-4 w-4 flex-shrink-0" />
                                        <span className="truncate">{contact.phone_mobile || contact.phone_work}</span>
                                    </div>
                                )}
                            </div>

                            {/* スペーサー */}
                            <div className="flex-1" />

                            {/* アクション */}
                            <div className="flex items-center gap-1">
                                {contact.email && (
                                    <a href={`mailto:${contact.email}`}>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="text-slate-400 hover:text-purple-400"
                                        >
                                            <Mail className="h-4 w-4" />
                                        </Button>
                                    </a>
                                )}
                                <Link to={`/contacts/${contact.id}`}>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-white"
                                    >
                                        <Edit className="h-4 w-4" />
                                    </Button>
                                </Link>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDeleteClick(contact)}
                                    className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-red-400"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            </main>

            {/* 削除確認ダイアログ */}
            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogContent className="bg-slate-800 border-slate-700">
                    <DialogHeader>
                        <DialogTitle className="text-white">連絡先を削除</DialogTitle>
                        <DialogDescription className="text-slate-400">
                            {contactToDelete && `「${getFullName(contactToDelete)}」を削除しますか？この操作は取り消せません。`}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setDeleteDialogOpen(false)}>
                            キャンセル
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleDeleteConfirm}
                            disabled={deleteMutation.isPending}
                        >
                            {deleteMutation.isPending ? '削除中...' : '削除'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
