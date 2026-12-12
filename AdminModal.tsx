import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Coins,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Gem,
  Gift,
  KeyRound,
  LogOut,
  Mail,
  Megaphone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminPlayerSummary,
  AdminPromoCode,
  AdminServerStats,
  ServerAnnouncement,
} from '../types/game';

interface AdminModalProps {
  onClose: () => void;
  onGiftSent: () => void;
}

type AdminTab = 'players' | 'gifts' | 'bulk' | 'codes_announce';

async function safeReadJson<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function AdminModal({ onClose, onGiftSent }: AdminModalProps) {
  const adminTokenRef = useRef<string | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [configured, setConfigured] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [usingEnvSecret, setUsingEnvSecret] = useState(false);

  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('players');

  // Players & Server Stats
  const [players, setPlayers] = useState<AdminPlayerSummary[]>([]);
  const [stats, setStats] = useState<AdminServerStats | null>(null);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [playerFilter, setPlayerFilter] = useState<'all' | 'banned'>('all');
  const [playerQuery, setPlayerQuery] = useState('');
  const [banReasonInput, setBanReasonInput] = useState('مخالفة قوانين الساحة');
  const [banningId, setBanningId] = useState<string | null>(null);
  const [playersFeedback, setPlayersFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Direct Player Editor
  const [editingPlayer, setEditingPlayer] = useState<AdminPlayerSummary | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editGems, setEditGems] = useState(0);
  const [editCoins, setEditCoins] = useState(0);
  const [editLevel, setEditLevel] = useState(1);
  const [editXp, setEditXp] = useState(0);
  const [editRankPoints, setEditRankPoints] = useState(1000);
  const [editUnlockAll, setEditUnlockAll] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  // Uncapped Gift Sender
  const [targetMode, setTargetMode] = useState<'single' | 'all'>('single');
  const [toPlayerId, setToPlayerId] = useState('');
  const [gems, setGems] = useState(1000);
  const [coins, setCoins] = useState(0);
  const [title, setTitle] = useState('هدية خاصة من الإدارة');
  const [message, setMessage] = useState('تم إرسال هذه المكافأة إلى بريدك في اللعبة مباشرة!');
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Bulk Actions
  const [bulkCoinsAmount, setBulkCoinsAmount] = useState(1000);
  const [broadcastTitle, setBroadcastTitle] = useState('إشعار إداري مهم');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Promo Codes & Announcements & Passcode
  const [promoCodes, setPromoCodes] = useState<AdminPromoCode[]>([]);
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoDesc, setNewPromoDesc] = useState('');
  const [newPromoGems, setNewPromoGems] = useState(500);
  const [newPromoCoins, setNewPromoCoins] = useState(500);
  const [promoSaving, setPromoSaving] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [announceText, setAnnounceText] = useState('');
  const [announceType, setAnnounceType] = useState<'info' | 'event' | 'warning'>('event');
  const [announceSaving, setAnnounceSaving] = useState(false);
  const [announceFeedback, setAnnounceFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [currentCodeInput, setCurrentCodeInput] = useState('');
  const [newCodeInput, setNewCodeInput] = useState('');
  const [codeSaving, setCodeSaving] = useState(false);
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const buildAdminHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'AmoNafea',
    };
    if (adminTokenRef.current) {
      headers.Authorization = `Bearer ${adminTokenRef.current}`;
    }
    return headers;
  }, []);

  const fetchAdminData = useCallback(async () => {
    setLoadingPlayers(true);
    try {
      const [playersRes, promosRes, announceRes] = await Promise.all([
        fetch('/api/admin/players', {
          credentials: 'include',
          headers: buildAdminHeaders(),
        }),
        fetch('/api/admin/promo-codes', {
          credentials: 'include',
          headers: buildAdminHeaders(),
        }),
        fetch('/api/announcement'),
      ]);

      if (!playersRes.ok) {
        if (playersRes.status === 401) {
          adminTokenRef.current = null;
          setAuthenticated(false);
        }
        return;
      }

      const playersData = await safeReadJson<{
        players?: AdminPlayerSummary[];
        stats?: AdminServerStats;
      }>(playersRes);
      setPlayers(playersData?.players ?? []);
      if (playersData?.stats) setStats(playersData.stats);

      if (promosRes.ok) {
        const promoData = await safeReadJson<{ codes?: AdminPromoCode[] }>(promosRes);
        setPromoCodes(promoData?.codes ?? []);
      }

      if (announceRes.ok) {
        const announceData = await safeReadJson<{ announcement?: ServerAnnouncement | null }>(announceRes);
        if (announceData?.announcement) {
          setAnnounceText(announceData.announcement.text);
          setAnnounceType(announceData.announcement.type);
        }
      }
    } catch {
      // ignore transient error
    } finally {
      setLoadingPlayers(false);
    }
  }, [buildAdminHeaders]);

  const loadAdminStatus = useCallback(
    async (signal?: { active: boolean }) => {
      setLoadingStatus(true);
      setStatusError(null);
      try {
        const res = await fetch('/api/admin/status', { credentials: 'include' });
        const data = await safeReadJson<{
          configured?: boolean;
          authenticated?: boolean;
          usingEnvSecret?: boolean;
          error?: string;
        }>(res);
        if (signal && !signal.active) return;
        if (!res.ok || !data || typeof data.configured !== 'boolean') {
          setStatusError(data?.error ?? `تعذر قراءة حالة لوحة الأدمن (${res.status})`);
          return;
        }
        setConfigured(Boolean(data.configured));
        setAuthenticated(Boolean(data.authenticated));
        setUsingEnvSecret(Boolean(data.usingEnvSecret));
        if (data.authenticated) {
          void fetchAdminData();
        }
      } catch {
        if (!signal || signal.active) {
          setStatusError('تعذر الاتصال بالسيرفر للتحقق من كود الأدمن.');
        }
      } finally {
        if (!signal || signal.active) {
          setLoadingStatus(false);
        }
      }
    },
    [fetchAdminData]
  );

  useEffect(() => {
    const signal = { active: true };
    void loadAdminStatus(signal);
    return () => {
      signal.active = false;
    };
  }, [loadAdminStatus]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    const endpoint = configured ? '/api/admin/login' : '/api/admin/setup';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await safeReadJson<{ ok?: boolean; token?: string; error?: string }>(res);
      if (!res.ok || !data?.ok) {
        const baseError = data?.error ?? `تعذر التحقق من الكود (${res.status})`;
        if (res.status === 401 && usingEnvSecret) {
          setAuthError(`${baseError} — تأكد من ADMIN_PASSCODE.`);
        } else {
          setAuthError(baseError);
        }
        return;
      }
      if (data.token) adminTokenRef.current = data.token;
      setConfigured(true);
      setAuthenticated(true);
      setPasscodeInput('');
      await fetchAdminData();
    } catch {
      setAuthError('تعذر الاتصال بالسيرفر');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    adminTokenRef.current = null;
    setAuthenticated(false);
    setPlayers([]);
    setStats(null);
    setEditingPlayer(null);
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
      });
    } catch {
      // ignore
    }
  };

  const startEditingPlayer = (p: AdminPlayerSummary) => {
    setEditingPlayer(p);
    setEditDisplayName(p.displayName);
    setEditGems(p.gems);
    setEditCoins(p.coins);
    setEditLevel(p.level || 1);
    setEditXp(p.xp ?? 0);
    setEditRankPoints(p.rankPoints ?? 1000);
    setEditUnlockAll(false);
    setPlayersFeedback(null);
  };

  const handleSavePlayerEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer) return;
    setEditSaving(true);
    setPlayersFeedback(null);
    try {
      const res = await fetch('/api/admin/update-player', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({
          playerId: editingPlayer.playerId,
          displayName: editDisplayName.trim(),
          gems: Math.max(0, Math.floor(editGems)),
          coins: Math.max(0, Math.floor(editCoins)),
          level: Math.max(1, Math.min(9999, Math.floor(editLevel))),
          xp: Math.max(0, Math.floor(editXp)),
          rankPoints: Math.max(0, Math.floor(editRankPoints)),
          unlockAll: editUnlockAll,
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        players?: AdminPlayerSummary[];
        stats?: AdminServerStats;
        error?: string;
      }>(res);
      if (!res.ok || !data?.ok) {
        setPlayersFeedback({ ok: false, text: data?.error ?? 'تعذر حفظ تعديلات اللاعب' });
        return;
      }
      if (data.players) setPlayers(data.players);
      if (data.stats) setStats(data.stats);
      setPlayersFeedback({
        ok: true,
        text: `تم تحديث حساب ${editDisplayName} (${editingPlayer.playerId}) بنجاح!`,
      });
      setEditingPlayer(null);
      onGiftSent();
    } catch {
      setPlayersFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleClearPlayerMail = async (playerId: string, name: string) => {
    setPlayersFeedback(null);
    try {
      const res = await fetch('/api/admin/clear-mail', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({ playerId }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        players?: AdminPlayerSummary[];
        stats?: AdminServerStats;
        error?: string;
      }>(res);
      if (!res.ok || !data?.ok) {
        setPlayersFeedback({ ok: false, text: data?.error ?? 'تعذر تفريغ البريد' });
        return;
      }
      if (data.players) setPlayers(data.players);
      if (data.stats) setStats(data.stats);
      setPlayersFeedback({ ok: true, text: `تم مسح بريد اللاعب ${name} بالكامل.` });
    } catch {
      setPlayersFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    }
  };

  const handleDeletePlayer = async (playerId: string, name: string) => {
    setPlayersFeedback(null);
    try {
      const res = await fetch(`/api/admin/player/${encodeURIComponent(playerId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: buildAdminHeaders(),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        players?: AdminPlayerSummary[];
        stats?: AdminServerStats;
        error?: string;
      }>(res);
      if (!res.ok || !data?.ok) {
        setPlayersFeedback({ ok: false, text: data?.error ?? 'تعذر حذف الحساب' });
        return;
      }
      if (data.players) setPlayers(data.players);
      if (data.stats) setStats(data.stats);
      if (editingPlayer?.playerId === playerId) setEditingPlayer(null);
      setPlayersFeedback({ ok: true, text: `تم حذف الحساب ${name} (${playerId}) من السيرفر.` });
    } catch {
      setPlayersFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    }
  };

  const handleToggleBan = async (player: AdminPlayerSummary) => {
    setPlayersFeedback(null);
    setBanningId(player.playerId);
    const nextBanned = !player.banned;
    try {
      const res = await fetch('/api/admin/ban', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({
          toPlayerId: player.playerId,
          banned: nextBanned,
          banReason: nextBanned ? banReasonInput.trim() || 'مخالفة قوانين الساحة' : '',
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        banned?: boolean;
        targetLabel?: string;
        players?: AdminPlayerSummary[];
        stats?: AdminServerStats;
        error?: string;
      }>(res);
      if (!res.ok || !data?.ok) {
        setPlayersFeedback({ ok: false, text: data?.error ?? 'تعذر تحديث حالة الحظر' });
        return;
      }
      if (data.players) setPlayers(data.players);
      if (data.stats) setStats(data.stats);
      setPlayersFeedback({
        ok: true,
        text: data.banned
          ? `تم حظر اللاعب ${data.targetLabel ?? player.displayName}.`
          : `تم فك الحظر عن ${data.targetLabel ?? player.displayName}.`,
      });
    } catch {
      setPlayersFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    } finally {
      setBanningId(null);
    }
  };

  const handleSendGift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendFeedback(null);
    setSending(true);
    try {
      const res = await fetch('/api/admin/send-gift', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({
          targetMode,
          toPlayerId,
          gems: Math.max(0, Math.floor(gems)),
          coins: Math.max(0, Math.floor(coins)),
          title,
          message,
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        recipientCount?: number;
        targetLabel?: string;
        players?: AdminPlayerSummary[];
        stats?: AdminServerStats;
        error?: string;
      }>(res);
      if (!res.ok || !data?.ok) {
        setSendFeedback({ ok: false, text: data?.error ?? 'تعذر إرسال الهدية' });
        return;
      }
      if (data.players) setPlayers(data.players);
      if (data.stats) setStats(data.stats);
      setSendFeedback({
        ok: true,
        text: `تم إرسال الهدية بنجاح إلى ${data.targetLabel ?? 'المستلم'} (${data.recipientCount ?? 1})!`,
      });
      if (targetMode === 'single') setToPlayerId('');
      onGiftSent();
    } catch {
      setSendFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    } finally {
      setSending(false);
    }
  };

  const handleBulkAction = async (
    action: 'zero_all_gems' | 'reset_all_levels' | 'grant_all_coins' | 'broadcast_mail'
  ) => {
    setBulkBusy(true);
    setBulkFeedback(null);
    try {
      const res = await fetch('/api/admin/bulk-action', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({
          action,
          coins: bulkCoinsAmount,
          title: broadcastTitle,
          message: broadcastMessage,
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        message?: string;
        players?: AdminPlayerSummary[];
        stats?: AdminServerStats;
        error?: string;
      }>(res);
      if (!res.ok || !data?.ok) {
        setBulkFeedback({ ok: false, text: data?.error ?? 'فشل تنفيذ الإجراء الجماعي' });
        return;
      }
      if (data.players) setPlayers(data.players);
      if (data.stats) setStats(data.stats);
      setBulkFeedback({ ok: true, text: data.message ?? 'تم تنفيذ الإجراء الجماعي بنجاح!' });
      if (action === 'broadcast_mail') setBroadcastMessage('');
      onGiftSent();
    } catch {
      setBulkFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoSaving(true);
    setPromoFeedback(null);
    try {
      const res = await fetch('/api/admin/promo-codes', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({
          code: newPromoCode,
          desc: newPromoDesc,
          gems: Math.max(0, Math.floor(newPromoGems)),
          coins: Math.max(0, Math.floor(newPromoCoins)),
        }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        codes?: AdminPromoCode[];
        stats?: AdminServerStats;
        error?: string;
      }>(res);
      if (!res.ok || !data?.ok) {
        setPromoFeedback({ ok: false, text: data?.error ?? 'تعذر إنشاء الكود' });
        return;
      }
      if (data.codes) setPromoCodes(data.codes);
      if (data.stats) setStats(data.stats);
      setNewPromoCode('');
      setNewPromoDesc('');
      setPromoFeedback({ ok: true, text: 'تم إضافة كود الهدية على السيرفر!' });
    } catch {
      setPromoFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    } finally {
      setPromoSaving(false);
    }
  };

  const handleDeletePromo = async (code: string) => {
    setPromoFeedback(null);
    try {
      const res = await fetch(`/api/admin/promo-codes/${encodeURIComponent(code)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: buildAdminHeaders(),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        codes?: AdminPromoCode[];
        stats?: AdminServerStats;
      }>(res);
      if (res.ok && data?.ok) {
        if (data.codes) setPromoCodes(data.codes);
        if (data.stats) setStats(data.stats);
      }
    } catch {
      // ignore
    }
  };

  const handlePublishAnnouncement = async (clearOnly = false) => {
    setAnnounceSaving(true);
    setAnnounceFeedback(null);
    try {
      const res = await fetch('/api/admin/announcement', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({
          text: clearOnly ? '' : announceText.trim(),
          type: announceType,
        }),
      });
      const data = await safeReadJson<{ ok?: boolean; error?: string }>(res);
      if (!res.ok || !data?.ok) {
        setAnnounceFeedback({ ok: false, text: data?.error ?? 'تعذر تحديث الإعلان' });
        return;
      }
      if (clearOnly) setAnnounceText('');
      setAnnounceFeedback({
        ok: true,
        text: clearOnly ? 'تم مسح الإعلان العام من اللوبي.' : 'تم نشر الإعلان العام لجميع اللاعبين!',
      });
      onGiftSent();
    } catch {
      setAnnounceFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    } finally {
      setAnnounceSaving(false);
    }
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeFeedback(null);
    setCodeSaving(true);
    try {
      const res = await fetch('/api/admin/change-passcode', {
        method: 'POST',
        credentials: 'include',
        headers: buildAdminHeaders(),
        body: JSON.stringify({
          currentPasscode: currentCodeInput,
          newPasscode: newCodeInput,
        }),
      });
      const data = await safeReadJson<{ ok?: boolean; token?: string; error?: string }>(res);
      if (!res.ok || !data?.ok) {
        setCodeFeedback({ ok: false, text: data?.error ?? 'تعذر تحديث الكود' });
        return;
      }
      if (data.token) adminTokenRef.current = data.token;
      setCurrentCodeInput('');
      setNewCodeInput('');
      setCodeFeedback({ ok: true, text: 'تم تحديث كود الأدمن وتشفيره بنجاح!' });
    } catch {
      setCodeFeedback({ ok: false, text: 'تعذر الاتصال بالسيرفر' });
    } finally {
      setCodeSaving(false);
    }
  };

  const bannedCount = players.filter((p) => p.banned).length;
  const visiblePlayers = players.filter((p) => {
    if (playerFilter === 'banned' && !p.banned) return false;
    const q = playerQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.displayName.toLowerCase().includes(q) ||
      p.playerId.toLowerCase().includes(q) ||
      (p.email ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      className="fixed inset-0 z-50 bg-[#030612] text-slate-100 flex items-stretch justify-stretch p-0"
    >
      <div className="w-full h-full bg-[#030612] flex flex-col overflow-hidden">
        {/* Luminous Sapphire Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-l from-[#071329] via-[#0b1c3d] to-[#1a0b2e] border-b border-cyan-400/35 text-white flex items-center justify-between gap-3 shrink-0 shadow-[0_6px_30px_rgba(0,229,255,0.12)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-purple-500 text-slate-950 flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(0,229,255,0.35)]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="admin-modal-title" className="font-display font-black text-base sm:text-lg truncate">
                مركز قيادة الأدمن المتكامل
              </h2>
              <p className="text-xs text-cyan-200 truncate">
                إدارة شاملة للحسابات · جواهر بلا حد · تصفير السيرفر · أكواد وإعلانات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {authenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[36px] px-3 rounded-xl bg-[#071329] hover:bg-[#0b1c3d] border border-cyan-500/35 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع وإغلاق لوحة الأدمن"
              className="h-9 px-3.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/60 flex items-center justify-center gap-1.5 text-xs font-bold text-rose-100 cursor-pointer transition-all active:scale-95"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
              <span>رجوع</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loadingStatus ? (
            <div className="py-12 text-center text-sm font-bold text-cyan-200">
              جارٍ التحقق من حالة لوحة الأدمن...
            </div>
          ) : statusError ? (
            <div className="max-w-md mx-auto py-8 flex flex-col items-center gap-4 text-center">
              <p className="text-sm font-bold text-rose-200 bg-rose-950/60 border border-rose-500/50 px-4 py-3 rounded-2xl w-full">
                {statusError}
              </p>
              <button
                type="button"
                onClick={() => void loadAdminStatus()}
                className="min-h-[42px] px-5 rounded-xl bg-cyan-500 text-slate-950 text-xs font-display font-black flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          ) : !authenticated ? (
            <form onSubmit={handleAuthSubmit} className="max-w-md mx-auto py-6 flex flex-col gap-4">
              <div className="p-4 rounded-2xl bg-[#071329] border border-cyan-400/40 text-xs text-cyan-100 leading-relaxed">
                <p className="font-bold">
                  أدخل كود الدخول الخاص بالأدمن لفتح لوحة التحكم الكاملة (06 550 634 70 بالمسافات أو بدونها).
                </p>
              </div>

              <div>
                <label htmlFor="admin-passcode-input" className="block text-xs font-bold text-cyan-200 mb-1.5">
                  {configured ? 'كود الدخول للأدمن' : 'اكتب كود الأدمن الذي تريده'}
                </label>
                <div className="relative">
                  <input
                    id="admin-passcode-input"
                    type={showPasscode ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="أدخل الكود هنا..."
                    dir="ltr"
                    className="w-full min-h-[46px] px-11 rounded-xl bg-[#071329] border border-cyan-500/45 text-base font-mono-num font-bold text-center text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'إخفاء الكود' : 'إظهار الكود'}
                    className="absolute inset-y-0 left-2 flex items-center px-2 text-cyan-300 hover:text-white cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <p className="text-xs font-bold text-rose-200 bg-rose-950/70 border border-rose-500/50 px-3 py-2 rounded-xl">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="min-h-[46px] w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {authSubmitting
                    ? 'جارٍ التحقق...'
                    : configured
                    ? 'دخول إلى لوحة الأدمن'
                    : 'تفعيل الكود والدخول'}
                </span>
              </button>
            </form>
          ) : (
            <div className="max-w-6xl mx-auto flex flex-col gap-5">
              {/* Live Server KPIs */}
              {stats && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div className="p-3 rounded-2xl bg-[#071329] border border-cyan-400/35">
                    <div className="text-[11px] text-cyan-300 font-bold flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      <span>إجمالي الحسابات</span>
                    </div>
                    <div className="text-lg font-mono-num font-black text-white mt-0.5">
                      {stats.totalPlayers.toLocaleString('ar-EG')}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#071329] border border-rose-400/35">
                    <div className="text-[11px] text-rose-300 font-bold flex items-center gap-1">
                      <Ban className="w-3.5 h-3.5" />
                      <span>المحظورون</span>
                    </div>
                    <div className="text-lg font-mono-num font-black text-rose-200 mt-0.5">
                      {stats.bannedPlayers.toLocaleString('ar-EG')}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#071329] border border-cyan-400/35">
                    <div className="text-[11px] text-cyan-300 font-bold flex items-center gap-1">
                      <Gem className="w-3.5 h-3.5" />
                      <span>جواهر السيرفر</span>
                    </div>
                    <div className="text-lg font-mono-num font-black text-cyan-200 mt-0.5">
                      {stats.totalGems.toLocaleString('ar-EG')}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#071329] border border-emerald-400/35">
                    <div className="text-[11px] text-emerald-300 font-bold flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" />
                      <span>عملات السيرفر</span>
                    </div>
                    <div className="text-lg font-mono-num font-black text-emerald-200 mt-0.5">
                      {stats.totalCoins.toLocaleString('ar-EG')}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#071329] border border-purple-400/35">
                    <div className="text-[11px] text-purple-300 font-bold flex items-center gap-1">
                      <Database className="w-3.5 h-3.5" />
                      <span>الغرف النشطة</span>
                    </div>
                    <div className="text-lg font-mono-num font-black text-purple-200 mt-0.5">
                      {stats.activeRooms.toLocaleString('ar-EG')}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#071329] border border-emerald-400/35">
                    <div className="text-[11px] text-emerald-300 font-bold flex items-center gap-1">
                      <Activity className="w-3.5 h-3.5" />
                      <span>المتصلون الآن</span>
                    </div>
                    <div className="text-lg font-mono-num font-black text-white mt-0.5">
                      {stats.connectedSockets.toLocaleString('ar-EG')}
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#071329] p-1.5 rounded-2xl border border-cyan-500/30">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'players', label: 'اللاعبون والتعديل المباشر', icon: Users },
                      { id: 'gifts', label: 'إرسال جواهر بلا حد', icon: Gift },
                      { id: 'bulk', label: 'إجراءات السيرفر الجماعية', icon: Sparkles },
                      { id: 'codes_announce', label: 'الأكواد والإعلانات والأمان', icon: Megaphone },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-display font-black flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                            : 'text-slate-300 hover:bg-[#0b1c3d]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => void fetchAdminData()}
                  disabled={loadingPlayers}
                  className="min-h-[36px] px-3 rounded-xl bg-[#0b1c3d] hover:bg-[#122b5c] border border-cyan-500/35 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingPlayers ? 'animate-spin' : ''}`} />
                  <span>تحديث</span>
                </button>
              </div>

              {/* TAB 1: PLAYERS & DIRECT ACCOUNT EDITOR */}
              {activeTab === 'players' && (
                <div className="flex flex-col gap-4">
                  {/* Direct Editor Card when a player is selected */}
                  {editingPlayer && (
                    <form
                      onSubmit={handleSavePlayerEdit}
                      className="p-4 rounded-2xl bg-gradient-to-br from-[#071329] to-[#0b1c3d] border-2 border-cyan-400/65 flex flex-col gap-3 shadow-[0_0_24px_rgba(0,229,255,0.18)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Edit3 className="w-4 h-4 text-cyan-300" />
                          <h3 className="font-display font-black text-sm text-white">
                            تعديل مباشر لحساب: {editingPlayer.displayName} ({editingPlayer.playerId})
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingPlayer(null)}
                          className="px-2.5 py-1 rounded-lg bg-[#050c1f] text-slate-300 hover:text-white text-xs font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-cyan-200 mb-1">الاسم</label>
                          <input
                            type="text"
                            value={editDisplayName}
                            onChange={(e) => setEditDisplayName(e.target.value)}
                            maxLength={20}
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-cyan-500/40 text-xs font-bold text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-cyan-200 mb-1">
                            الجواهر (بلا حد!)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={editGems}
                            onChange={(e) => setEditGems(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-cyan-500/40 text-xs font-mono-num font-bold text-cyan-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-emerald-200 mb-1">العملات</label>
                          <input
                            type="number"
                            min={0}
                            value={editCoins}
                            onChange={(e) => setEditCoins(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-emerald-500/40 text-xs font-mono-num font-bold text-emerald-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-purple-200 mb-1">الليفل</label>
                          <input
                            type="number"
                            min={1}
                            max={9999}
                            value={editLevel}
                            onChange={(e) => setEditLevel(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-purple-500/40 text-xs font-mono-num font-bold text-purple-200"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-300 mb-1">الخبرة XP</label>
                          <input
                            type="number"
                            min={0}
                            value={editXp}
                            onChange={(e) => setEditXp(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-slate-700 text-xs font-mono-num font-bold text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-cyan-200 mb-1">نقاط التصنيف</label>
                          <input
                            type="number"
                            min={0}
                            value={editRankPoints}
                            onChange={(e) => setEditRankPoints(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-cyan-500/40 text-xs font-mono-num font-bold text-cyan-200"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label className="flex items-center gap-2 text-xs font-bold text-emerald-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editUnlockAll}
                            onChange={(e) => setEditUnlockAll(e.target.checked)}
                            className="w-4 h-4 accent-emerald-400"
                          />
                          <Unlock className="w-3.5 h-3.5" />
                          <span>فتح جميع الشخصيات والأسلحة والأزياء والسكينات لهذا الحساب</span>
                        </label>

                        <button
                          type="submit"
                          disabled={editSaving}
                          className="min-h-[38px] px-5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-display font-black text-xs cursor-pointer"
                        >
                          {editSaving ? 'جارٍ الحفظ...' : 'حفظ التعديلات على السيرفر'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Search + Filter + Ban Reason */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                    <div className="relative">
                      <Search className="w-4 h-4 text-cyan-400 absolute right-3 top-3 pointer-events-none" />
                      <input
                        type="text"
                        value={playerQuery}
                        onChange={(e) => setPlayerQuery(e.target.value)}
                        placeholder="ابحث بالاسم أو المعرّف أو البريد..."
                        className="w-full min-h-[40px] pr-9 pl-3 rounded-xl bg-[#071329] border border-cyan-500/35 text-xs font-bold text-white"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 bg-[#071329] p-1 rounded-xl border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setPlayerFilter('all')}
                        className={`flex-1 min-h-[32px] rounded-lg text-xs font-display font-bold cursor-pointer ${
                          playerFilter === 'all' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        الكل ({players.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlayerFilter('banned')}
                        className={`flex-1 min-h-[32px] rounded-lg text-xs font-display font-bold cursor-pointer ${
                          playerFilter === 'banned' ? 'bg-rose-600 text-white' : 'text-rose-300'
                        }`}
                      >
                        المحظورون ({bannedCount})
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={140}
                      value={banReasonInput}
                      onChange={(e) => setBanReasonInput(e.target.value)}
                      placeholder="سبب الحظر الافتراضي..."
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#071329] border border-rose-500/35 text-xs font-bold text-rose-100"
                    />
                  </div>

                  {playersFeedback && (
                    <div
                      className={`text-xs font-bold px-3.5 py-2.5 rounded-xl border flex items-center gap-2 ${
                        playersFeedback.ok
                          ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-200'
                          : 'bg-rose-950/60 border-rose-400/50 text-rose-200'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{playersFeedback.text}</span>
                    </div>
                  )}

                  {visiblePlayers.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-cyan-500/30 text-center text-xs font-bold text-slate-400">
                      لا يوجد حسابات مطابقة للبحث حالياً.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800/80 rounded-2xl border border-cyan-500/30 bg-[#071329] overflow-hidden">
                      {visiblePlayers.map((p) => (
                        <div
                          key={p.playerId}
                          className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                            p.banned ? 'bg-rose-950/35' : 'hover:bg-[#0b1c3d]/70'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold text-white">
                              <span className="truncate">{p.displayName}</span>
                              {p.banned && (
                                <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black">
                                  محظور
                                </span>
                              )}
                              <span className="font-mono-num text-cyan-300 text-xs">{p.playerId}</span>
                              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 font-mono-num text-[10px]">
                                Lv.{p.level}
                              </span>
                              {p.email && (
                                <span className="font-mono-num text-[11px] text-slate-400 truncate" dir="ltr">
                                  {p.email}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-num text-slate-400 mt-1">
                              <span className="text-cyan-300">{p.gems.toLocaleString('ar-EG')} 💎</span>
                              <span className="text-emerald-300">{p.coins.toLocaleString('ar-EG')} 🪙</span>
                              <span>RP {p.rankPoints ?? 1000}</span>
                              <span>بريد معلق: {p.unclaimedMailCount}</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditingPlayer(p)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>تعديل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTargetMode('single');
                                setToPlayerId(p.playerId);
                                setActiveTab('gifts');
                              }}
                              className="min-h-[34px] px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/45 text-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Gift className="w-3.5 h-3.5" />
                              <span>هدية</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleClearPlayerMail(p.playerId, p.displayName)}
                              title="تفريغ بريد اللاعب"
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#050c1f] hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={banningId === p.playerId}
                              onClick={() => void handleToggleBan(p)}
                              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer ${
                                p.banned
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                  : 'bg-rose-600 hover:bg-rose-500 text-white'
                              }`}
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{p.banned ? 'فك' : 'حظر'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeletePlayer(p.playerId, p.displayName)}
                              title="حذف الحساب نهائياً"
                              className="min-h-[34px] px-2.5 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: UNCAPPED GIFTS */}
              {activeTab === 'gifts' && (
                <form
                  onSubmit={handleSendGift}
                  className="p-5 rounded-2xl bg-[#071329] border border-cyan-400/40 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-black text-base text-white">
                      إرسال جواهر وعملات بلا حد إلى البريد
                    </h3>
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#030612] border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setTargetMode('single')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold flex items-center gap-1 cursor-pointer ${
                          targetMode === 'single' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>معرّف محدد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTargetMode('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold flex items-center gap-1 cursor-pointer ${
                          targetMode === 'all' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>الجميع ({players.length})</span>
                      </button>
                    </div>
                  </div>

                  {targetMode === 'single' && (
                    <div>
                      <label htmlFor="admin-target-id" className="block text-xs font-bold text-cyan-200 mb-1">
                        معرّف اللاعب المستلم
                      </label>
                      <input
                        id="admin-target-id"
                        type="text"
                        required
                        value={toPlayerId}
                        onChange={(e) => setToPlayerId(e.target.value)}
                        placeholder="AN-12345"
                        dir="ltr"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-[#030612] border border-cyan-500/40 text-sm font-mono-num font-bold text-center text-white"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-400 ml-1">اختصار سريع بلا سقف:</span>
                    {[
                      { label: '٠ جوهرة', g: 0, c: 500 },
                      { label: '١٠,٠٠٠ 💎', g: 10000, c: 0 },
                      { label: '١٠٠,٠٠٠ 💎', g: 100000, c: 0 },
                      { label: '١,٠٠٠,٠٠٠ 💎', g: 1000000, c: 0 },
                      { label: '١٠,٠٠٠,٠٠٠ 💎', g: 10000000, c: 1000000 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setGems(preset.g);
                          setCoins(preset.c);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0b1c3d] hover:bg-cyan-500/25 border border-cyan-400/35 text-[11px] font-bold text-cyan-200 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="admin-gems" className="block text-xs font-bold text-cyan-200 mb-1">
                        عدد الجواهر (بدون حد أقصى)
                      </label>
                      <div className="relative">
                        <input
                          id="admin-gems"
                          type="number"
                          min={0}
                          value={gems}
                          onChange={(e) => setGems(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full min-h-[42px] px-3 rounded-xl bg-[#030612] border border-cyan-500/40 text-sm font-mono-num font-bold text-cyan-200"
                        />
                        <Gem className="w-4 h-4 text-cyan-400 absolute left-3 top-3 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="admin-coins" className="block text-xs font-bold text-emerald-200 mb-1">
                        عدد العملات (بدون حد أقصى)
                      </label>
                      <div className="relative">
                        <input
                          id="admin-coins"
                          type="number"
                          min={0}
                          value={coins}
                          onChange={(e) => setCoins(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full min-h-[42px] px-3 rounded-xl bg-[#030612] border border-emerald-500/40 text-sm font-mono-num font-bold text-emerald-200"
                        />
                        <Coins className="w-4 h-4 text-emerald-400 absolute left-3 top-3 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      maxLength={60}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="عنوان الرسالة"
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#030612] border border-slate-700 text-xs font-bold text-white"
                    />
                    <input
                      type="text"
                      maxLength={160}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="نص الرسالة"
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#030612] border border-slate-700 text-xs font-bold text-white"
                    />
                  </div>

                  {sendFeedback && (
                    <div
                      className={`text-xs font-bold px-3 py-2.5 rounded-xl border flex items-center gap-2 ${
                        sendFeedback.ok
                          ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-200'
                          : 'bg-rose-950/60 border-rose-400/50 text-rose-200'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{sendFeedback.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={sending}
                    className="min-h-[44px] w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {sending
                        ? 'جارٍ الإرسال...'
                        : targetMode === 'all'
                        ? `إرسال إلى جميع اللاعبين (${players.length})`
                        : 'إرسال الهدية إلى بريد اللاعب'}
                    </span>
                  </button>
                </form>
              )}

              {/* TAB 3: BULK SERVER ACTIONS */}
              {activeTab === 'bulk' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-[#071329] border border-rose-400/45 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-display font-black text-sm text-rose-200 flex items-center gap-2">
                        <Gem className="w-4 h-4 text-rose-400" />
                        <span>تصفير الجواهر لكل السيرفر (0 💎)</span>
                      </h3>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        يجعل رصيد الجواهر 0 في كل حساب مسجل بالاسم أو بجوجل، ويصفّر الجواهر في الرسائل غير المستلمة.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleBulkAction('zero_all_gems')}
                      className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-black text-xs cursor-pointer"
                    >
                      تصفير جواهر جميع الحسابات الآن
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#071329] border border-purple-400/45 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-display font-black text-sm text-purple-200 flex items-center gap-2">
                        <RotateCcw className="w-4 h-4 text-purple-300" />
                        <span>إعادة الليفل للمستوى 1 للجميع</span>
                      </h3>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        يعيد مستوى كل لاعب مسجل على السيرفر إلى الليفل 1 مع تصفير نقاط الخبرة XP.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleBulkAction('reset_all_levels')}
                      className="min-h-[40px] px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-display font-black text-xs cursor-pointer"
                    >
                      ضبط الليفل على 1 للجميع
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#071329] border border-emerald-400/45 flex flex-col gap-3">
                    <h3 className="font-display font-black text-sm text-emerald-200 flex items-center gap-2">
                      <Coins className="w-4 h-4 text-emerald-300" />
                      <span>منح عملات مباشرة لكل السيرفر</span>
                    </h3>
                    <input
                      type="number"
                      min={1}
                      value={bulkCoinsAmount}
                      onChange={(e) => setBulkCoinsAmount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#030612] border border-emerald-500/40 text-xs font-mono-num font-bold text-emerald-200"
                    />
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleBulkAction('grant_all_coins')}
                      className="min-h-[40px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-xs cursor-pointer"
                    >
                      إضافة العملات لجميع اللاعبين
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#071329] border border-cyan-400/45 flex flex-col gap-2.5">
                    <h3 className="font-display font-black text-sm text-cyan-200 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-cyan-300" />
                      <span>بريد إداري جماعي للكل</span>
                    </h3>
                    <input
                      type="text"
                      maxLength={60}
                      value={broadcastTitle}
                      onChange={(e) => setBroadcastTitle(e.target.value)}
                      placeholder="عنوان الرسالة"
                      className="w-full min-h-[36px] px-3 rounded-xl bg-[#030612] border border-slate-700 text-xs font-bold text-white"
                    />
                    <input
                      type="text"
                      maxLength={220}
                      value={broadcastMessage}
                      onChange={(e) => setBroadcastMessage(e.target.value)}
                      placeholder="اكتب نص الرسالة الجماعية..."
                      className="w-full min-h-[36px] px-3 rounded-xl bg-[#030612] border border-slate-700 text-xs font-bold text-white"
                    />
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleBulkAction('broadcast_mail')}
                      className="min-h-[40px] px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-black text-xs cursor-pointer"
                    >
                      إرسال رسالة للجميع
                    </button>
                  </div>

                  {bulkFeedback && (
                    <div
                      className={`md:col-span-2 text-xs font-bold px-3.5 py-2.5 rounded-xl border flex items-center gap-2 ${
                        bulkFeedback.ok
                          ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-200'
                          : 'bg-rose-950/60 border-rose-400/50 text-rose-200'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{bulkFeedback.text}</span>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: PROMO CODES + LOBBY ANNOUNCEMENTS + PASSCODE */}
              {activeTab === 'codes_announce' && (
                <div className="flex flex-col gap-4">
                  {/* Global Announcement */}
                  <div className="p-4 rounded-2xl bg-[#071329] border border-cyan-400/45 flex flex-col gap-3">
                    <h3 className="font-display font-black text-sm text-cyan-200 flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-cyan-300" />
                      <span>إعلان عام يظهر في اللوبي لكل اللاعبين</span>
                    </h3>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={announceType}
                        onChange={(e) => setAnnounceType(e.target.value as 'info' | 'event' | 'warning')}
                        className="min-h-[40px] px-3 rounded-xl bg-[#030612] border border-cyan-500/40 text-xs font-bold text-white"
                      >
                        <option value="event">فعالية / حدث</option>
                        <option value="info">معلومة</option>
                        <option value="warning">تنبيه مهم</option>
                      </select>
                      <input
                        type="text"
                        maxLength={180}
                        value={announceText}
                        onChange={(e) => setAnnounceText(e.target.value)}
                        placeholder="اكتب نص الإعلان الذي سيظهر أعلى اللوبي..."
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#030612] border border-cyan-500/40 text-xs font-bold text-white"
                      />
                      <button
                        type="button"
                        disabled={announceSaving}
                        onClick={() => void handlePublishAnnouncement(false)}
                        className="min-h-[40px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-xs cursor-pointer"
                      >
                        نشر
                      </button>
                      <button
                        type="button"
                        disabled={announceSaving}
                        onClick={() => void handlePublishAnnouncement(true)}
                        className="min-h-[40px] px-3 rounded-xl bg-[#0b1c3d] hover:bg-[#122b5c] border border-slate-700 text-slate-300 font-display font-bold text-xs cursor-pointer"
                      >
                        مسح
                      </button>
                    </div>
                    {announceFeedback && (
                      <p className={`text-xs font-bold ${announceFeedback.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {announceFeedback.text}
                      </p>
                    )}
                  </div>

                  {/* Custom Promo Codes */}
                  <div className="p-4 rounded-2xl bg-[#071329] border border-purple-400/45 flex flex-col gap-3">
                    <h3 className="font-display font-black text-sm text-purple-200 flex items-center gap-2">
                      <Ticket className="w-4 h-4 text-purple-300" />
                      <span>إنشاء وإدارة أكواد الهدايا الخاصة</span>
                    </h3>
                    <form onSubmit={handleCreatePromo} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">الكود (إنجليزي)</label>
                        <input
                          type="text"
                          required
                          value={newPromoCode}
                          onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                          placeholder="VIP2026"
                          dir="ltr"
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-purple-500/40 text-xs font-mono-num font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">الوصف</label>
                        <input
                          type="text"
                          value={newPromoDesc}
                          onChange={(e) => setNewPromoDesc(e.target.value)}
                          placeholder="مكافأة بطولة 4 ضد 4"
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-slate-700 text-xs font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-cyan-200 mb-1">الجواهر</label>
                        <input
                          type="number"
                          min={0}
                          value={newPromoGems}
                          onChange={(e) => setNewPromoGems(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-cyan-500/40 text-xs font-mono-num font-bold text-cyan-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-emerald-200 mb-1">العملات</label>
                        <input
                          type="number"
                          min={0}
                          value={newPromoCoins}
                          onChange={(e) => setNewPromoCoins(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#030612] border border-emerald-500/40 text-xs font-mono-num font-bold text-emerald-200"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={promoSaving}
                        className="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-purple-400 to-cyan-400 text-slate-950 font-display font-black text-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إضافة كود</span>
                      </button>
                    </form>

                    {promoFeedback && (
                      <p className={`text-xs font-bold ${promoFeedback.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {promoFeedback.text}
                      </p>
                    )}

                    {promoCodes.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {promoCodes.map((pc) => (
                          <div
                            key={pc.code}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#030612] border border-purple-500/35 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono-num font-black text-purple-200">{pc.code}</div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {pc.desc} · {pc.gems} 💎 · {pc.coins} 🪙
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeletePromo(pc.code)}
                              className="p-1.5 rounded-lg bg-rose-950 hover:bg-rose-900 text-rose-200 cursor-pointer"
                              aria-label={`حذف ${pc.code}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Admin Passcode Manager */}
                  <div className="p-4 rounded-2xl bg-[#071329] border border-slate-700 flex flex-col gap-3">
                    <h3 className="font-display font-black text-sm text-white flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-cyan-300" />
                      <span>تغيير كود دخول الأدمن</span>
                    </h3>
                    {usingEnvSecret ? (
                      <p className="text-xs text-cyan-200">
                        كود الدخول مُدار حالياً عبر متغير البيئة ADMIN_PASSCODE.
                      </p>
                    ) : (
                      <form onSubmit={handleChangePasscode} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={currentCodeInput}
                          onChange={(e) => setCurrentCodeInput(e.target.value)}
                          dir="ltr"
                          placeholder="الكود الحالي"
                          className="w-full min-h-[38px] px-3 rounded-xl bg-[#030612] border border-slate-700 text-xs font-mono-num font-bold text-white"
                        />
                        <input
                          type="text"
                          required
                          minLength={6}
                          value={newCodeInput}
                          onChange={(e) => setNewCodeInput(e.target.value)}
                          dir="ltr"
                          placeholder="الكود الجديد"
                          className="w-full min-h-[38px] px-3 rounded-xl bg-[#030612] border border-slate-700 text-xs font-mono-num font-bold text-white"
                        />
                        <button
                          type="submit"
                          disabled={codeSaving}
                          className="min-h-[38px] px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-display font-black cursor-pointer"
                        >
                          {codeSaving ? 'جارٍ الحفظ...' : 'تحديث الكود'}
                        </button>
                        {codeFeedback && (
                          <div
                            className={`sm:col-span-3 text-xs font-bold ${
                              codeFeedback.ok ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {codeFeedback.text}
                          </div>
                        )}
                      </form>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
