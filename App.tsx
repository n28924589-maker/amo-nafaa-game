import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminModal } from './components/AdminModal';
import { CenterStage } from './components/CenterStage';
import { CombatArena } from './components/CombatArena';
import { CornerPad } from './components/CornerPad';
import { LobbyHub } from './components/LobbyHub';
import { MailboxModal } from './components/MailboxModal';
import { PlayerAuthModal } from './components/PlayerAuthModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopAndEvolutionModal } from './components/ShopAndEvolutionModal';
import { ViewportProvider } from './context/ViewportContext';
import {
  generateChallengeRound,
  getCardIntervalMs,
  isCardMatchAt,
} from './data/challenges';
import {
  CHARACTERS_CATALOG,
  DEFAULT_PLAYER_PROFILE,
  OUTFITS_CATALOG,
  PAD_SKINS_CATALOG,
  QUESTS_CATALOG,
  WEAPONS_CATALOG,
  WEAPON_SKINS_CATALOG,
  applyMatchRewards,
  calculateRankPoints,
  getRankInfo,
  sanitizeControlsSettings,
} from './data/progression';
import { useRoomSocket } from './hooks/useRoomSocket';
import type {
  ArenaMode,
  ChallengeRound,
  CharacterId,
  CombatFormat,
  CombatInputPayload,
  CombatMapId,
  CombatSnapshot,
  DifficultyLevel,
  GameState,
  MailItem,
  ModeSelection,
  OutfitId,
  PadSkinId,
  PlayerId,
  PlayerProfile,
  PlayerSlot,
  RewardSummary,
  ServerAnnouncement,
  ServerPlayerAccount,
  UserControlsSettings,
  WeaponId,
  WeaponSkinId,
} from './types/game';
import { createCombatRuntime, stepCombatRuntime } from './utils/combatEngine';
import type { CombatRuntime } from './utils/combatEngine';
import { soundFX } from './utils/sound';

const PROFILE_STORAGE_KEY = 'amo_nafea_profile_v2';
const RESET_MIGRATION_KEY = 'amo_nafea_reset_v3_done';

function loadInitialProfile(): PlayerProfile {
  try {
    const alreadyMigrated = localStorage.getItem(RESET_MIGRATION_KEY) === '1';
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      if (!alreadyMigrated) localStorage.setItem(RESET_MIGRATION_KEY, '1');
      return { ...DEFAULT_PLAYER_PROFILE, gems: 0, level: 1, xp: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const merged: PlayerProfile = {
      ...DEFAULT_PLAYER_PROFILE,
      ...parsed,
      gems: alreadyMigrated ? (typeof parsed.gems === 'number' ? Math.max(0, parsed.gems) : 0) : 0,
      level: alreadyMigrated ? (typeof parsed.level === 'number' && parsed.level >= 1 ? parsed.level : 1) : 1,
      xp: alreadyMigrated ? (typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : 0) : 0,
      unlockedCharacters: parsed.unlockedCharacters?.length
        ? parsed.unlockedCharacters
        : DEFAULT_PLAYER_PROFILE.unlockedCharacters,
      unlockedOutfits: parsed.unlockedOutfits?.length
        ? parsed.unlockedOutfits
        : DEFAULT_PLAYER_PROFILE.unlockedOutfits,
      unlockedPadSkins: parsed.unlockedPadSkins?.length
        ? parsed.unlockedPadSkins
        : DEFAULT_PLAYER_PROFILE.unlockedPadSkins,
      unlockedWeapons: parsed.unlockedWeapons?.length
        ? parsed.unlockedWeapons
        : DEFAULT_PLAYER_PROFILE.unlockedWeapons,
      unlockedWeaponSkins: parsed.unlockedWeaponSkins?.length
        ? parsed.unlockedWeaponSkins
        : DEFAULT_PLAYER_PROFILE.unlockedWeaponSkins,
      equippedWeaponSkin: parsed.equippedWeaponSkin ?? DEFAULT_PLAYER_PROFILE.equippedWeaponSkin,
      controlsSettings: sanitizeControlsSettings(parsed.controlsSettings),
      claimedQuestIds: parsed.claimedQuestIds ?? [],
    };
    if (!alreadyMigrated) {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(merged));
      localStorage.setItem(RESET_MIGRATION_KEY, '1');
    }
    return merged;
  } catch {
    return { ...DEFAULT_PLAYER_PROFILE, gems: 0, level: 1, xp: 0 };
  }
}

function createInitialPlayers(profile: PlayerProfile): PlayerSlot[] {
  return [
    {
      id: 1,
      corner: 'top-right',
      active: true,
      isBot: false,
      name: 'البطل (أنت)',
      score: 0,
      streak: 0,
      padStatus: 'idle',
      statusLabel: '',
      statusDelta: '',
      lastReactionMs: null,
      keyHint: 'P',
      accentHex: '#2563EB',
      colorName: 'أزرق',
      characterId: profile.equippedCharacter,
      outfitId: profile.equippedOutfit,
      padSkinId: profile.equippedPadSkin,
      eraId: profile.eraId,
      level: profile.level,
      weaponId: profile.equippedWeapon,
      weaponSkinId: profile.equippedWeaponSkin ?? 'cyber_neon',
    },
    {
      id: 2,
      corner: 'top-left',
      active: true,
      isBot: true,
      name: 'روبوت ٢',
      score: 0,
      streak: 0,
      padStatus: 'idle',
      statusLabel: '',
      statusDelta: '',
      lastReactionMs: null,
      keyHint: 'Q',
      accentHex: '#EF4444',
      colorName: 'أحمر',
      characterId: 'young_champion',
      outfitId: 'cyber_ninja',
      padSkinId: 'crimson_ruby',
      eraId: 'pharaoh_kingdom',
      level: 2,
      weaponId: 'pistol',
    },
    {
      id: 3,
      corner: 'bottom-right',
      active: false,
      isBot: true,
      name: 'لاعب ٣',
      score: 0,
      streak: 0,
      padStatus: 'idle',
      statusLabel: '',
      statusDelta: '',
      lastReactionMs: null,
      keyHint: 'M',
      accentHex: '#10B981',
      colorName: 'أخضر',
      characterId: 'pharaoh_king',
      outfitId: 'pharaoh_crown',
      padSkinId: 'emerald_jade',
      eraId: 'greek_olympia',
      level: 3,
      weaponId: 'smg',
    },
    {
      id: 4,
      corner: 'bottom-left',
      active: false,
      isBot: true,
      name: 'لاعب ٤',
      score: 0,
      streak: 0,
      padStatus: 'idle',
      statusLabel: '',
      statusDelta: '',
      lastReactionMs: null,
      keyHint: 'Z',
      accentHex: '#F97316',
      colorName: 'برتقالي',
      characterId: 'arabian_knight',
      outfitId: 'knight_armor',
      padSkinId: 'oasis_sand',
      eraId: 'arabian_golden',
      level: 4,
      weaponId: 'shotgun',
    },
  ];
}

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadInitialProfile());
  const [serverAccount, setServerAccount] = useState<ServerPlayerAccount | null>(null);
  const [mailItems, setMailItems] = useState<MailItem[]>([]);
  const [banNotice, setBanNotice] = useState<string | null>(null);
  const authTokenRef = useRef<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const [shopOpen, setShopOpen] = useState(false);
  const [shopTab, setShopTab] = useState<'characters' | 'skins' | 'earn'>('characters');
  const [muted, setMuted] = useState(false);
  const [tabletopFlip, setTabletopFlip] = useState(false);
  const [lastReward, setLastReward] = useState<RewardSummary | null>(null);
  const [announcement, setAnnouncement] = useState<ServerAnnouncement | null>(null);

  // Local Game Configuration & Party State
  const [arenaMode, setArenaMode] = useState<ArenaMode>('combat');
  const [combatFormat, setCombatFormat] = useState<CombatFormat>('br50');
  const [combatMapId, setCombatMapId] = useState<CombatMapId>('pharaoh_temple');
  const [selectedMode, setSelectedMode] = useState<ModeSelection>('mix');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [botPower, setBotPower] = useState<number>(90);
  const [totalRounds, setTotalRounds] = useState<number>(5);

  const [gameState, setGameState] = useState<GameState>('LOBBY');
  const [roundNumber, setRoundNumber] = useState(1);
  const [countdownValue, setCountdownValue] = useState(3);
  const [round, setRound] = useState<ChallengeRound | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [resultBanner, setResultBanner] = useState('');
  const [players, setPlayers] = useState<PlayerSlot[]>(() => createInitialPlayers(loadInitialProfile()));

  // Local Combat State
  const [localCombatSnapshot, setLocalCombatSnapshot] = useState<CombatSnapshot | null>(null);
  const localCombatRuntimeRef = useRef<CombatRuntime | null>(null);
  const localCombatIntervalRef = useRef<number | null>(null);

  // Local Party Timers & Refs
  const roundStartEpochRef = useRef<number>(0);
  const roundAnsweredRef = useRef<Set<PlayerId>>(new Set());
  const matchOrderRef = useRef<PlayerId[]>([]);
  const localTapsRef = useRef<number>(0);
  const partyRewardGrantedRef = useRef(false);
  const combatRewardGrantedRef = useRef(false);

  const countdownTimerRef = useRef<number | null>(null);
  const slideTimerRef = useRef<number | null>(null);
  const botTimersRef = useRef<number[]>([]);

  const room = useRoomSocket();
  const isRemote = Boolean(room.roomCode && room.snapshot);
  const remoteSnapshot = room.snapshot;
  const isHost = isRemote ? remoteSnapshot?.hostSeatId === room.mySeatId : true;
  const myPlayerId: PlayerId = isRemote ? (room.mySeatId ?? 1) : 1;

  // Derived active state (remote overrides local when inside a room)
  const activeArenaMode = isRemote ? (remoteSnapshot!.arenaMode ?? 'party') : arenaMode;
  const activeCombatFormat = isRemote ? (remoteSnapshot!.combatFormat ?? '1v1') : combatFormat;
  const activeCombatMapId = isRemote ? (remoteSnapshot!.combatMapId ?? 'pharaoh_temple') : combatMapId;
  const activeCombatSnapshot = isRemote ? (remoteSnapshot?.combat ?? null) : localCombatSnapshot;

  const activeGameState = isRemote ? remoteSnapshot!.gameState : gameState;
  const activeMode = isRemote ? remoteSnapshot!.selectedMode : selectedMode;
  const activeDifficulty = isRemote ? remoteSnapshot!.difficulty : difficulty;
  const activeBotPower = isRemote ? (remoteSnapshot!.botPower ?? 90) : botPower;
  const activeTotalRounds = isRemote ? remoteSnapshot!.totalRounds : totalRounds;
  const activeRoundNumber = isRemote ? remoteSnapshot!.roundNumber : roundNumber;
  const activeCountdown = isRemote ? remoteSnapshot!.countdownValue : countdownValue;
  const activeRound = isRemote ? remoteSnapshot!.round : round;
  const activeSlideIndex = isRemote ? remoteSnapshot!.slideIndex : slideIndex;
  const activeBanner = isRemote ? remoteSnapshot!.resultBanner : resultBanner;
  const activePlayers = isRemote ? remoteSnapshot!.players : players;

  const buildAuthHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'AmoNafea',
    };
    if (authTokenRef.current) {
      headers.Authorization = `Bearer ${authTokenRef.current}`;
    }
    return headers;
  }, []);

  const applyServerAccountToLocal = useCallback(
    (acct: ServerPlayerAccount, mail?: MailItem[]) => {
      setServerAccount(acct);
      if (mail) setMailItems(mail);
      setProfile((prev) => {
        const next: PlayerProfile = {
          ...prev,
          playerId: acct.playerId,
          displayName: acct.displayName,
          email: acct.email,
          gems: acct.gems,
          coins: acct.coins,
          xp: typeof acct.xp === 'number' ? acct.xp : prev.xp,
          level: acct.level,
          eraId: acct.eraId,
          equippedCharacter: acct.characterId,
          equippedOutfit: acct.outfitId,
          equippedPadSkin: acct.padSkinId ?? prev.equippedPadSkin,
          equippedWeapon: acct.weaponId,
          equippedWeaponSkin: acct.weaponSkinId ?? prev.equippedWeaponSkin,
          unlockedCharacters: acct.unlockedCharacters?.length
            ? acct.unlockedCharacters
            : prev.unlockedCharacters,
          unlockedOutfits: acct.unlockedOutfits?.length
            ? acct.unlockedOutfits
            : prev.unlockedOutfits,
          unlockedPadSkins: acct.unlockedPadSkins?.length
            ? acct.unlockedPadSkins
            : prev.unlockedPadSkins,
          unlockedWeapons: acct.unlockedWeapons?.length
            ? acct.unlockedWeapons
            : prev.unlockedWeapons,
          unlockedWeaponSkins: acct.unlockedWeaponSkins?.length
            ? acct.unlockedWeaponSkins
            : prev.unlockedWeaponSkins,
          controlsSettings: acct.controlsSettings
            ? sanitizeControlsSettings(acct.controlsSettings)
            : sanitizeControlsSettings(prev.controlsSettings),
          matchesPlayed: typeof acct.matchesPlayed === 'number' ? acct.matchesPlayed : prev.matchesPlayed,
          roundsWon: typeof acct.roundsWon === 'number' ? acct.roundsWon : prev.roundsWon,
          totalTaps: typeof acct.totalTaps === 'number' ? acct.totalTaps : prev.totalTaps,
          headshotsCount: typeof acct.headshotsCount === 'number' ? acct.headshotsCount : prev.headshotsCount,
          claimedQuestIds: acct.claimedQuestIds ?? prev.claimedQuestIds,
        };
        try {
          localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === 1
            ? {
                ...p,
                name: acct.displayName,
                characterId: acct.characterId,
                outfitId: acct.outfitId,
                padSkinId: acct.padSkinId ?? p.padSkinId,
                eraId: acct.eraId,
                level: acct.level,
                weaponId: acct.weaponId,
                weaponSkinId: acct.weaponSkinId ?? p.weaponSkinId,
              }
            : p
        )
      );
    },
    []
  );

  const refreshMyServerAccount = useCallback(() => {
    fetch('/api/player/me', {
      credentials: 'include',
      headers: buildAuthHeaders(),
    })
      .then(async (res) => {
        if (res.status === 403) {
          const errData = (await res.json().catch(() => null)) as { error?: string; banned?: boolean } | null;
          if (errData?.banned) {
            authTokenRef.current = null;
            setServerAccount(null);
            setMailItems([]);
            setBanNotice(errData.error ?? 'هذا الحساب محظور من الإدارة');
          }
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { account: ServerPlayerAccount; mail: MailItem[] };
        if (data.account) {
          setBanNotice(null);
          applyServerAccountToLocal(data.account, data.mail);
        }
      })
      .catch(() => {
        // guest mode fallback
      });
  }, [applyServerAccountToLocal, buildAuthHeaders]);

  const refreshAnnouncement = useCallback(() => {
    fetch('/api/announcement')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { announcement?: ServerAnnouncement | null } | null) => {
        if (data && 'announcement' in data) {
          setAnnouncement(data.announcement ?? null);
        }
      })
      .catch(() => {});
  }, []);

  // Restore signed-in session from HttpOnly cookie and load announcement on initial load
  useEffect(() => {
    let active = true;
    refreshAnnouncement();
    fetch('/api/player/me', { credentials: 'include' })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 403) {
          const errData = (await res.json().catch(() => null)) as { error?: string; banned?: boolean } | null;
          if (active && errData?.banned) {
            authTokenRef.current = null;
            setServerAccount(null);
            setMailItems([]);
            setBanNotice(errData.error ?? 'هذا الحساب محظور من الإدارة');
          }
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { account: ServerPlayerAccount; mail: MailItem[] };
        if (active && data.account) {
          setBanNotice(null);
          applyServerAccountToLocal(data.account, data.mail);
        }
      })
      .catch(() => {
        // guest mode fallback
      });
    return () => {
      active = false;
    };
  }, [applyServerAccountToLocal, refreshAnnouncement]);

  const persistProfile = useCallback(
    (next: PlayerProfile) => {
      setProfile(next);
      try {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === 1
            ? {
                ...p,
                name: next.displayName || p.name,
                characterId: next.equippedCharacter,
                outfitId: next.equippedOutfit,
                padSkinId: next.equippedPadSkin,
                eraId: next.eraId,
                level: next.level,
                weaponId: next.equippedWeapon,
                weaponSkinId: next.equippedWeaponSkin ?? 'cyber_neon',
              }
            : p
        )
      );
      if (isRemote) {
        room.updateSeat({
          name: next.displayName,
          characterId: next.equippedCharacter,
          outfitId: next.equippedOutfit,
          padSkinId: next.equippedPadSkin,
          eraId: next.eraId,
          level: next.level,
          weaponId: next.equippedWeapon,
          weaponSkinId: next.equippedWeaponSkin ?? 'cyber_neon',
        });
      }
      if (serverAccount) {
        const rp = calculateRankPoints(next);
        const rTier = getRankInfo(rp).tier;
        const cleanControls = sanitizeControlsSettings(next.controlsSettings);
        setServerAccount((prev) =>
          prev
            ? {
                ...prev,
                displayName: next.displayName || prev.displayName,
                gems: next.gems,
                coins: next.coins,
                xp: next.xp,
                level: next.level,
                eraId: next.eraId,
                characterId: next.equippedCharacter,
                outfitId: next.equippedOutfit,
                padSkinId: next.equippedPadSkin,
                weaponId: next.equippedWeapon,
                weaponSkinId: next.equippedWeaponSkin ?? 'cyber_neon',
                unlockedCharacters: next.unlockedCharacters,
                unlockedOutfits: next.unlockedOutfits,
                unlockedPadSkins: next.unlockedPadSkins,
                unlockedWeapons: next.unlockedWeapons,
                unlockedWeaponSkins: next.unlockedWeaponSkins ?? ['default', 'cyber_neon'],
                controlsSettings: cleanControls,
                matchesPlayed: next.matchesPlayed,
                roundsWon: next.roundsWon,
                totalTaps: next.totalTaps,
                headshotsCount: next.headshotsCount,
                claimedQuestIds: next.claimedQuestIds,
                rankPoints: rp,
                rankTier: rTier,
              }
            : prev
        );
        void fetch('/api/player/sync', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(),
          body: JSON.stringify({
            displayName: next.displayName,
            gems: next.gems,
            coins: next.coins,
            xp: next.xp,
            level: next.level,
            eraId: next.eraId,
            characterId: next.equippedCharacter,
            outfitId: next.equippedOutfit,
            padSkinId: next.equippedPadSkin,
            weaponId: next.equippedWeapon,
            weaponSkinId: next.equippedWeaponSkin ?? 'cyber_neon',
            unlockedCharacters: next.unlockedCharacters,
            unlockedOutfits: next.unlockedOutfits,
            unlockedPadSkins: next.unlockedPadSkins,
            unlockedWeapons: next.unlockedWeapons,
            unlockedWeaponSkins: next.unlockedWeaponSkins ?? ['default', 'cyber_neon'],
            controlsSettings: cleanControls,
            matchesPlayed: next.matchesPlayed,
            roundsWon: next.roundsWon,
            totalTaps: next.totalTaps,
            headshotsCount: next.headshotsCount,
            claimedQuestIds: next.claimedQuestIds,
            rankPoints: rp,
          }),
        }).then(async (res) => {
          if (res.status === 403) {
            const errData = (await res.json().catch(() => null)) as { error?: string; banned?: boolean } | null;
            if (errData?.banned) {
              authTokenRef.current = null;
              setServerAccount(null);
              setMailItems([]);
              setBanNotice(errData.error ?? 'هذا الحساب محظور من الإدارة');
            }
          }
        }).catch(() => {
          // ignore network hiccup
        });
      }
    },
    [buildAuthHeaders, isRemote, room, serverAccount]
  );

  const handleRegisterPlayer = async (displayName: string, email?: string) => {
    try {
      const res = await fetch('/api/player/register', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          displayName,
          email,
          coins: profile.coins,
          gems: profile.gems,
          xp: profile.xp,
          level: profile.level,
          eraId: profile.eraId,
          characterId: profile.equippedCharacter,
          outfitId: profile.equippedOutfit,
          padSkinId: profile.equippedPadSkin,
          weaponId: profile.equippedWeapon,
          weaponSkinId: profile.equippedWeaponSkin ?? 'cyber_neon',
          unlockedCharacters: profile.unlockedCharacters,
          unlockedOutfits: profile.unlockedOutfits,
          unlockedPadSkins: profile.unlockedPadSkins,
          unlockedWeapons: profile.unlockedWeapons,
          unlockedWeaponSkins: profile.unlockedWeaponSkins ?? ['default', 'cyber_neon'],
          controlsSettings: sanitizeControlsSettings(profile.controlsSettings),
          matchesPlayed: profile.matchesPlayed,
          roundsWon: profile.roundsWon,
          totalTaps: profile.totalTaps,
          headshotsCount: profile.headshotsCount,
          claimedQuestIds: profile.claimedQuestIds,
        }),
      });
      const data = (await res.json()) as {
        account?: ServerPlayerAccount;
        mail?: MailItem[];
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.account) {
        return { ok: false, error: data.error ?? 'تعذر التسجيل' };
      }
      if (data.token) authTokenRef.current = data.token;
      applyServerAccountToLocal(data.account, data.mail ?? []);
      soundFX.playVictory();
      return { ok: true, playerId: data.account.playerId };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالسيرفر' };
    }
  };

  const handleLoginById = async (identifier: string) => {
    try {
      const res = await fetch('/api/player/login', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ identifier }),
      });
      const data = (await res.json()) as {
        account?: ServerPlayerAccount;
        mail?: MailItem[];
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.account) {
        if (res.status === 403) {
          setBanNotice(data.error ?? 'هذا الحساب محظور من الإدارة');
        }
        return { ok: false, error: data.error ?? 'معرّف أو بريد غير صحيح' };
      }
      if (data.token) authTokenRef.current = data.token;
      setBanNotice(null);
      applyServerAccountToLocal(data.account, data.mail ?? []);
      soundFX.playCorrect();
      return { ok: true };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالسيرفر' };
    }
  };

  const handleLinkEmail = async (email: string) => {
    try {
      const res = await fetch('/api/player/link-email', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        account?: ServerPlayerAccount;
        error?: string;
      };
      if (!res.ok || !data.account) {
        return { ok: false, error: data.error ?? 'تعذر ربط البريد' };
      }
      applyServerAccountToLocal(data.account);
      soundFX.playCorrect();
      return { ok: true };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالسيرفر' };
    }
  };

  const handleGoogleAuth = async (email: string, displayName?: string) => {
    try {
      const res = await fetch('/api/player/google-auth', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          email,
          displayName: displayName || profile.displayName || undefined,
          coins: profile.coins,
          gems: profile.gems,
          xp: profile.xp,
          level: profile.level,
          eraId: profile.eraId,
          characterId: profile.equippedCharacter,
          outfitId: profile.equippedOutfit,
          padSkinId: profile.equippedPadSkin,
          weaponId: profile.equippedWeapon,
          weaponSkinId: profile.equippedWeaponSkin ?? 'cyber_neon',
          unlockedCharacters: profile.unlockedCharacters,
          unlockedOutfits: profile.unlockedOutfits,
          unlockedPadSkins: profile.unlockedPadSkins,
          unlockedWeapons: profile.unlockedWeapons,
          unlockedWeaponSkins: profile.unlockedWeaponSkins ?? ['default', 'cyber_neon'],
          controlsSettings: sanitizeControlsSettings(profile.controlsSettings),
          matchesPlayed: profile.matchesPlayed,
          roundsWon: profile.roundsWon,
          totalTaps: profile.totalTaps,
          headshotsCount: profile.headshotsCount,
          claimedQuestIds: profile.claimedQuestIds,
        }),
      });
      const data = (await res.json()) as {
        account?: ServerPlayerAccount;
        mail?: MailItem[];
        token?: string;
        isNew?: boolean;
        error?: string;
      };
      if (!res.ok || !data.account) {
        if (res.status === 403) {
          setBanNotice(data.error ?? 'هذا الحساب محظور من الإدارة');
        }
        return { ok: false, error: data.error ?? 'تعذر تسجيل الدخول بحساب جوجل' };
      }
      if (data.token) authTokenRef.current = data.token;
      setBanNotice(null);
      applyServerAccountToLocal(data.account, data.mail ?? []);
      soundFX.playVictory();
      return { ok: true, playerId: data.account.playerId, isNew: data.isNew };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالسيرفر' };
    }
  };

  const handleLogoutPlayer = async () => {
    try {
      await fetch('/api/player/logout', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
      });
    } catch {
      // ignore network error on sign out
    }
    authTokenRef.current = null;
    setServerAccount(null);
    setMailItems([]);
    setProfile((prev) => {
      const next: PlayerProfile = {
        ...prev,
        playerId: undefined,
        email: undefined,
      };
      try {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleClaimMail = async (mailId: string) => {
    try {
      const res = await fetch('/api/mail/claim', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ mailId }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { account: ServerPlayerAccount; mail: MailItem[] };
      applyServerAccountToLocal(data.account, data.mail);
      soundFX.playVictory();
    } catch {
      // ignore
    }
  };

  const handleClaimAllMail = async () => {
    try {
      const res = await fetch('/api/mail/claim-all', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
        body: JSON.stringify({}),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { account: ServerPlayerAccount; mail: MailItem[] };
      applyServerAccountToLocal(data.account, data.mail);
      soundFX.playVictory();
    } catch {
      // ignore
    }
  };

  const handleSendGiftMail = async (payload: {
    toPlayerId: string;
    gems: number;
    coins: number;
    message: string;
  }) => {
    try {
      const res = await fetch('/api/mail/send', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        account?: ServerPlayerAccount;
        mail?: MailItem[];
        error?: string;
      };
      if (!res.ok || !data.account) {
        return { ok: false, error: data.error ?? 'تعذر الإرسال' };
      }
      applyServerAccountToLocal(data.account, data.mail ?? mailItems);
      soundFX.playCorrect();
      return { ok: true };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالسيرفر' };
    }
  };

  const clearPartyTimers = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (slideTimerRef.current !== null) {
      window.clearTimeout(slideTimerRef.current);
      slideTimerRef.current = null;
    }
    botTimersRef.current.forEach((id) => window.clearTimeout(id));
    botTimersRef.current = [];
  }, []);

  const stopLocalCombatLoop = useCallback(() => {
    if (localCombatIntervalRef.current !== null) {
      window.clearInterval(localCombatIntervalRef.current);
      localCombatIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPartyTimers();
      stopLocalCombatLoop();
    };
  }, [clearPartyTimers, stopLocalCombatLoop]);

  // Grant match rewards when Party GameOVER triggers
  useEffect(() => {
    if (activeGameState === 'GAMEOVER' && !partyRewardGrantedRef.current) {
      partyRewardGrantedRef.current = true;
      const activeList = activePlayers.filter((p) => p.active);
      const topScore = Math.max(...activeList.map((p) => p.score), 0);
      const me = activeList.find((p) => p.id === myPlayerId);
      const won = Boolean(me && me.score >= topScore && topScore > 0);
      const { nextProfile, summary } = applyMatchRewards(profile, {
        won,
        playerScore: me?.score ?? 0,
        tapsInMatch: localTapsRef.current,
        isRemote,
      });
      setLastReward(summary);
      persistProfile(nextProfile);
    }
    if (activeGameState !== 'GAMEOVER') {
      partyRewardGrantedRef.current = false;
    }
  }, [activeGameState, activePlayers, isRemote, myPlayerId, persistProfile, profile]);

  // Grant match rewards when Combat Arena finishes
  useEffect(() => {
    if (activeCombatSnapshot?.finished && !combatRewardGrantedRef.current) {
      combatRewardGrantedRef.current = true;
      const me = activeCombatSnapshot.fighters.find((f) => f.id === myPlayerId);
      const won = Boolean(
        me &&
          activeCombatSnapshot.winnerTeam &&
          me.team === activeCombatSnapshot.winnerTeam
      );
      const { nextProfile, summary } = applyMatchRewards(profile, {
        won,
        playerScore: (me?.kills ?? 0) * 12,
        tapsInMatch: me?.kills ?? 0,
        headshotsInMatch: me?.headshots ?? 0,
        isRemote,
      });
      setLastReward(summary);
      persistProfile(nextProfile);
    }
    if (!activeCombatSnapshot?.finished) {
      combatRewardGrantedRef.current = false;
    }
  }, [activeCombatSnapshot, isRemote, myPlayerId, persistProfile, profile]);

  // Local Party Engine
  const finishLocalRound = useCallback(
    (banner: string, currentRoundNum: number, maxRounds: number) => {
      clearPartyTimers();
      setResultBanner(banner);
      soundFX.playVictory();
      if (currentRoundNum >= maxRounds) {
        setGameState('GAMEOVER');
      } else {
        setGameState('RESULT');
      }
    },
    [clearPartyTimers]
  );

  const handleLocalPadPress = useCallback(
    (playerId: PlayerId) => {
      if (gameState === 'LOBBY') {
        setPlayers((prev) =>
          prev.map((p) => {
            if (p.id !== playerId || p.id === 1) return p;
            if (!p.active) return { ...p, active: true, isBot: false, name: `لاعب ${p.id}` };
            if (!p.isBot) return { ...p, isBot: true, name: `روبوت ${p.id}` };
            return { ...p, active: false };
          })
        );
        return;
      }

      if (gameState !== 'PLAYING' || !round) return;
      if (roundAnsweredRef.current.has(playerId)) return;

      const isMatch = isCardMatchAt(round, slideIndex);
      const slide = round.slides[slideIndex];
      const reactionMs = Math.max(80, Date.now() - roundStartEpochRef.current);

      if (isMatch) {
        roundAnsweredRef.current.add(playerId);
        matchOrderRef.current.push(playerId);
        const rank = matchOrderRef.current.length;
        const pts = rank === 1 ? round.roundPoints : Math.max(5, Math.round(round.roundPoints * 0.6));
        if (playerId === 1) localTapsRef.current += 1;
        soundFX.playCorrect();

        let shouldFinish = false;
        setPlayers((prev) => {
          const next = prev.map((p) =>
            p.id === playerId
              ? {
                  ...p,
                  score: p.score + pts,
                  streak: p.streak + 1,
                  lastReactionMs: reactionMs,
                  padStatus: (rank === 1 ? 'winner' : 'second') as PlayerSlot['padStatus'],
                  statusLabel: rank === 1 ? 'الأول!' : 'الثاني',
                  statusDelta: `+${pts}`,
                }
              : p
          );
          const activeUnlocked = next.filter((p) => p.active && p.padStatus !== 'locked').length;
          if (rank >= 2 || matchOrderRef.current.length >= activeUnlocked) {
            shouldFinish = true;
          }
          return next;
        });

        if (shouldFinish) {
          const firstId = matchOrderRef.current[0];
          const firstPlayer = players.find((p) => p.id === firstId);
          finishLocalRound(
            `أسرع استجابة: ${firstPlayer?.name ?? 'بطل'} (+${round.roundPoints})`,
            round.roundNumber,
            round.totalRounds
          );
        }
      } else {
        soundFX.playWrong();
        const penalty = slide?.isTrap ? 8 : 4;
        let allLocked = false;
        setPlayers((prev) => {
          const next = prev.map((p) =>
            p.id === playerId
              ? {
                  ...p,
                  score: Math.max(0, p.score - penalty),
                  streak: 0,
                  padStatus: (slide?.isTrap ? 'trap' : 'locked') as PlayerSlot['padStatus'],
                  statusLabel: slide?.isTrap ? 'فخ!' : 'خطأ',
                  statusDelta: `-${penalty}`,
                }
              : p
          );
          allLocked = !next.some(
            (p) => p.active && p.padStatus !== 'locked' && !roundAnsweredRef.current.has(p.id)
          );
          return next;
        });
        if (allLocked) {
          finishLocalRound('أُقفلت جميع الأزرار في هذه الجولة!', round.roundNumber, round.totalRounds);
        }
      }
    },
    [finishLocalRound, gameState, players, round, slideIndex]
  );

  // Schedule slide advancement & bot reactions when PLAYING locally
  useEffect(() => {
    if (isRemote || gameState !== 'PLAYING' || !round) return;

    const isMatch = isCardMatchAt(round, slideIndex);
    if (isMatch) {
      players.forEach((p) => {
        if (p.active && p.isBot && !roundAnsweredRef.current.has(p.id) && p.padStatus !== 'locked') {
          const delay = 250 + Math.floor(Math.random() * 290);
          const tid = window.setTimeout(() => {
            handleLocalPadPress(p.id);
          }, delay);
          botTimersRef.current.push(tid);
        }
      });
    }

    const interval = getCardIntervalMs(difficulty);
    slideTimerRef.current = window.setTimeout(() => {
      if (slideIndex + 1 < round.slides.length) {
        setSlideIndex((prev) => prev + 1);
      } else {
        finishLocalRound('انتهى عرض البطاقات!', round.roundNumber, round.totalRounds);
      }
    }, interval);

    return () => {
      if (slideTimerRef.current !== null) {
        window.clearTimeout(slideTimerRef.current);
        slideTimerRef.current = null;
      }
      botTimersRef.current.forEach((id) => window.clearTimeout(id));
      botTimersRef.current = [];
    };
  }, [difficulty, finishLocalRound, gameState, handleLocalPadPress, isRemote, players, round, slideIndex]);

  const startLocalRound = useCallback(
    (nextRoundNum: number) => {
      clearPartyTimers();
      roundAnsweredRef.current.clear();
      matchOrderRef.current = [];
      setPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          padStatus: 'idle',
          statusLabel: '',
          statusDelta: '',
          lastReactionMs: null,
        }))
      );

      const generated = generateChallengeRound(selectedMode, difficulty, nextRoundNum, totalRounds);
      setRound(generated);
      setRoundNumber(nextRoundNum);
      setSlideIndex(0);
      setCountdownValue(3);
      setGameState('COUNTDOWN');
      soundFX.playTick();

      let count = 3;
      countdownTimerRef.current = window.setInterval(() => {
        count -= 1;
        if (count > 0) {
          setCountdownValue(count);
          soundFX.playTick();
        } else {
          if (countdownTimerRef.current !== null) {
            window.clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          roundStartEpochRef.current = Date.now();
          setGameState('PLAYING');
          soundFX.playStart();
        }
      }, 750);
    },
    [clearPartyTimers, difficulty, selectedMode, totalRounds]
  );

  const handleStartPartyGame = () => {
    setLastReward(null);
    localTapsRef.current = 0;
    if (isRemote) {
      room.startGame();
      return;
    }
    setPlayers((prev) => prev.map((p) => ({ ...p, score: 0, streak: 0 })));
    startLocalRound(1);
  };

  const handleNextRound = () => {
    if (isRemote) {
      room.nextRound();
      return;
    }
    startLocalRound(roundNumber + 1);
  };

  const handleReturnLobby = () => {
    if (isRemote) {
      room.returnLobby();
      return;
    }
    clearPartyTimers();
    setGameState('LOBBY');
    setRound(null);
  };

  // Start Combat Headshot Arena
  const handleStartCombat = () => {
    setLastReward(null);
    combatRewardGrantedRef.current = false;
    if (isRemote) {
      room.startCombat();
      return;
    }
    stopLocalCombatLoop();
    const runtime = createCombatRuntime(players, combatFormat, combatMapId, true, difficulty, botPower);
    localCombatRuntimeRef.current = runtime;
    const initStep = stepCombatRuntime(runtime, Date.now());
    setLocalCombatSnapshot(initStep.snapshot);
    soundFX.playStart();

    localCombatIntervalRef.current = window.setInterval(() => {
      const rt = localCombatRuntimeRef.current;
      if (!rt) {
        stopLocalCombatLoop();
        return;
      }
      const { snapshot, soundCue } = stepCombatRuntime(rt, Date.now());
      setLocalCombatSnapshot(snapshot);
      if (soundCue === 'shot') soundFX.playShot(snapshot.lastShotWeaponId);
      else if (soundCue === 'hit') soundFX.playHit();
      else if (soundCue === 'headshot') soundFX.playHeadshot();
      else if (soundCue === 'heal') soundFX.playHeal();
      else if (soundCue === 'shield') soundFX.playShield();
      else if (soundCue === 'pickup') soundFX.playPickup();
      else if (soundCue === 'reload') soundFX.playReload();
      else if (soundCue === 'plane_jump') soundFX.playPlaneJump();
      else if (soundCue === 'vehicle_enter') soundFX.playVehicleEnter();
      else if (soundCue === 'vehicle_hit') soundFX.playVehicleHit();
      else if (soundCue === 'victory') {
        soundFX.playVictory();
        stopLocalCombatLoop();
      }
    }, 20);
  };

  const handleSendCombatInput = useCallback(
    (input: CombatInputPayload) => {
      if (isRemote) {
        room.sendCombatInput(input);
      } else if (localCombatRuntimeRef.current) {
        const prev = localCombatRuntimeRef.current.inputs[1];
        localCombatRuntimeRef.current.inputs[1] = {
          ...input,
          jump: Boolean(input.jump || prev?.jump),
          reload: Boolean(input.reload || prev?.reload),
          useMedkit: Boolean(input.useMedkit || prev?.useMedkit),
          deployBarrier: Boolean(input.deployBarrier || prev?.deployBarrier),
          jumpFromPlane: Boolean(input.jumpFromPlane || prev?.jumpFromPlane),
          vehicleAction: Boolean(input.vehicleAction || prev?.vehicleAction),
        };
      }
    },
    [isRemote, room]
  );

  const handleExitCombat = () => {
    if (isRemote) {
      room.exitCombat();
      return;
    }
    stopLocalCombatLoop();
    localCombatRuntimeRef.current = null;
    setLocalCombatSnapshot(null);
  };

  // Keyboard shortcuts for local corner pads during active party rounds
  useEffect(() => {
    if (isRemote || activeCombatSnapshot || activeGameState === 'LOBBY') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (shopOpen) return;
      const k = e.key.toLowerCase();
      if (k === 'p' || k === '1') handleLocalPadPress(1);
      else if (k === 'q' || k === '2') handleLocalPadPress(2);
      else if (k === 'm' || k === '3') handleLocalPadPress(3);
      else if (k === 'z' || k === '4') handleLocalPadPress(4);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCombatSnapshot, activeGameState, handleLocalPadPress, isRemote, shopOpen]);

  const handlePadPress = (playerId: PlayerId) => {
    if (isRemote) {
      if (activeGameState === 'LOBBY') {
        room.switchSeat(playerId, {
          characterId: profile.equippedCharacter,
          outfitId: profile.equippedOutfit,
          padSkinId: profile.equippedPadSkin,
          eraId: profile.eraId,
          level: profile.level,
          weaponId: profile.equippedWeapon,
        });
      } else if (activeGameState === 'PLAYING') {
        room.tap();
      }
    } else {
      handleLocalPadPress(playerId);
    }
  };

  // Shop Handlers
  const handleBuyOrEquipCharacter = (id: CharacterId) => {
    const unlocked = profile.unlockedCharacters.includes(id);
    if (unlocked) {
      persistProfile({ ...profile, equippedCharacter: id });
      soundFX.playTick();
      return;
    }
    const item = CHARACTERS_CATALOG.find((c) => c.id === id);
    if (!item || profile.coins < item.costCoins || profile.gems < item.costGems) return;
    soundFX.playVictory();
    persistProfile({
      ...profile,
      coins: profile.coins - item.costCoins,
      gems: profile.gems - item.costGems,
      unlockedCharacters: [...profile.unlockedCharacters, id],
      equippedCharacter: id,
    });
  };

  const handleBuyOrEquipOutfit = (id: OutfitId) => {
    const unlocked = profile.unlockedOutfits.includes(id);
    if (unlocked) {
      persistProfile({ ...profile, equippedOutfit: id });
      soundFX.playTick();
      return;
    }
    const item = OUTFITS_CATALOG.find((o) => o.id === id);
    if (!item || profile.coins < item.costCoins || profile.gems < item.costGems) return;
    soundFX.playVictory();
    persistProfile({
      ...profile,
      coins: profile.coins - item.costCoins,
      gems: profile.gems - item.costGems,
      unlockedOutfits: [...profile.unlockedOutfits, id],
      equippedOutfit: id,
    });
  };

  const handleBuyOrEquipPadSkin = (id: PadSkinId) => {
    const unlocked = profile.unlockedPadSkins.includes(id);
    if (unlocked) {
      persistProfile({ ...profile, equippedPadSkin: id });
      soundFX.playTick();
      return;
    }
    const item = PAD_SKINS_CATALOG.find((s) => s.id === id);
    if (!item || profile.coins < item.costCoins || profile.gems < item.costGems) return;
    soundFX.playVictory();
    persistProfile({
      ...profile,
      coins: profile.coins - item.costCoins,
      gems: profile.gems - item.costGems,
      unlockedPadSkins: [...profile.unlockedPadSkins, id],
      equippedPadSkin: id,
    });
  };

  const handleBuyOrEquipWeapon = (id: WeaponId) => {
    const unlocked = (profile.unlockedWeapons ?? ['pistol']).includes(id);
    if (unlocked) {
      persistProfile({ ...profile, equippedWeapon: id });
      if (localCombatRuntimeRef.current) {
        const me = localCombatRuntimeRef.current.fighters.find((f) => f.id === 1);
        if (me) me.weaponId = id;
      }
      soundFX.playTick();
      return;
    }
    const item = WEAPONS_CATALOG.find((w) => w.id === id);
    if (!item || profile.coins < item.costCoins || profile.gems < item.costGems) return;
    soundFX.playVictory();
    persistProfile({
      ...profile,
      coins: profile.coins - item.costCoins,
      gems: profile.gems - item.costGems,
      unlockedWeapons: [...(profile.unlockedWeapons ?? ['pistol']), id],
      equippedWeapon: id,
    });
    if (localCombatRuntimeRef.current) {
      const me = localCombatRuntimeRef.current.fighters.find((f) => f.id === 1);
      if (me) me.weaponId = id;
    }
  };

  const handleBuyOrEquipWeaponSkin = (id: WeaponSkinId) => {
    const currentUnlocked = profile.unlockedWeaponSkins ?? ['default', 'cyber_neon'];
    const unlocked = currentUnlocked.includes(id);
    if (unlocked) {
      persistProfile({ ...profile, equippedWeaponSkin: id });
      if (localCombatRuntimeRef.current) {
        const me = localCombatRuntimeRef.current.fighters.find((f) => f.id === 1);
        if (me) me.weaponSkinId = id;
      }
      soundFX.playTick();
      return;
    }
    const item = WEAPON_SKINS_CATALOG.find((s) => s.id === id);
    if (!item || profile.coins < item.costCoins || profile.gems < item.costGems) return;
    soundFX.playVictory();
    persistProfile({
      ...profile,
      coins: profile.coins - item.costCoins,
      gems: profile.gems - item.costGems,
      unlockedWeaponSkins: [...currentUnlocked, id],
      equippedWeaponSkin: id,
    });
    if (localCombatRuntimeRef.current) {
      const me = localCombatRuntimeRef.current.fighters.find((f) => f.id === 1);
      if (me) me.weaponSkinId = id;
    }
  };

  const handleClaimDaily = () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (profile.lastDailyClaim === todayStr) return;
    soundFX.playVictory();
    persistProfile({
      ...profile,
      coins: profile.coins + 150,
      gems: profile.gems + 3,
      lastDailyClaim: todayStr,
    });
  };

  const handleClaimQuest = (questId: string) => {
    if (profile.claimedQuestIds.includes(questId)) return;
    const quest = QUESTS_CATALOG.find((q) => q.id === questId);
    if (!quest) return;
    const progress = (profile[quest.metric] ?? 0) as number;
    if (progress < quest.target) return;
    soundFX.playVictory();
    persistProfile({
      ...profile,
      coins: profile.coins + quest.rewardCoins,
      gems: profile.gems + quest.rewardGems,
      claimedQuestIds: [...profile.claimedQuestIds, questId],
    });
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundFX.muted = next;
    setMuted(next);
  };

  const roomIdentity = {
    name: serverAccount?.displayName || profile.displayName || undefined,
    characterId: profile.equippedCharacter,
    outfitId: profile.equippedOutfit,
    padSkinId: profile.equippedPadSkin,
    eraId: profile.eraId,
    level: profile.level,
    weaponId: profile.equippedWeapon,
    weaponSkinId: profile.equippedWeaponSkin ?? 'cyber_neon',
  };

  const handleSaveControlsSettings = useCallback(
    (nextSettings: UserControlsSettings) => {
      persistProfile({
        ...profile,
        controlsSettings: sanitizeControlsSettings(nextSettings),
      });
      soundFX.playCorrect();
    },
    [persistProfile, profile]
  );

  const controlsSettings = sanitizeControlsSettings(profile.controlsSettings);
  const unreadMailCount = mailItems.filter((m) => !m.claimed).length;

  return (
    <ViewportProvider autoLandscape={controlsSettings.autoLandscape}>
      <div className="relative w-full h-full overflow-hidden">
        {showIntro && (
          <div className="fixed inset-0 z-50 bg-[#020617] flex flex-col items-center justify-center p-6 text-center select-none animate-fade-in">
            <div className="relative flex flex-col items-center gap-4 max-w-md w-full p-8 rounded-3xl bg-gradient-to-b from-[#0b1c3d]/90 to-[#050c1f]/95 border-2 border-cyan-400/65 shadow-[0_0_60px_rgba(0,229,255,0.35)]">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden shadow-2xl border-2 border-cyan-400/80 shrink-0">
                <img
                  src="/assets/aistudio/1797070485010_53e8c276.jpg"
                  alt="الباتل رويال"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-display font-black text-white tracking-wide">
                  الباتل رويال الأسطورية
                </h1>
                <p className="text-xs sm:text-sm font-display font-bold text-cyan-300">
                  من صنع المبرمج نافع
                </p>
              </div>
              <div className="w-36 h-1.5 rounded-full bg-slate-800 overflow-hidden my-2">
                <div className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 animate-pulse w-full" />
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowIntro(false);
                  soundFX.playStart();
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-display font-black text-sm sm:text-base shadow-xl border-2 border-amber-200 cursor-pointer transition-transform active:scale-95"
              >
                دخول المعركة الكبرى
              </button>
            </div>
          </div>
        )}

        {banNotice && (
          <div className="fixed top-3 inset-x-3 z-[60] max-w-xl mx-auto px-4 py-3 rounded-2xl bg-rose-950 border-2 border-rose-500 text-white shadow-2xl flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-display font-bold leading-relaxed">{banNotice}</p>
            <button
              type="button"
              onClick={() => setBanNotice(null)}
              className="min-h-[36px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-display font-black shrink-0 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}
        {activeCombatSnapshot ? (
          <CombatArena
            snapshot={activeCombatSnapshot}
            myPlayerId={myPlayerId}
            equippedWeapon={profile.equippedWeapon}
            unlockedWeapons={profile.unlockedWeapons ?? ['pistol']}
            equippedWeaponSkin={profile.equippedWeaponSkin ?? 'cyber_neon'}
            unlockedWeaponSkins={profile.unlockedWeaponSkins ?? ['default', 'cyber_neon']}
            coins={profile.coins}
            gems={profile.gems}
            isHost={isHost}
            isRemote={isRemote}
            muted={muted}
            micActive={room.micActive}
            speakerActive={room.speakerEnabled}
            onToggleMic={room.toggleMic}
            onToggleSpeaker={room.toggleSpeaker}
            controlsSettings={controlsSettings}
            lastReward={lastReward}
            onSendInput={handleSendCombatInput}
            onSelectWeapon={handleBuyOrEquipWeapon}
            onSelectWeaponSkin={handleBuyOrEquipWeaponSkin}
            onToggleMute={handleToggleMute}
            onOpenSettings={() => setSettingsOpen(true)}
            onUpdateControlsSettings={(nextSettings) =>
              persistProfile({
                ...profile,
                controlsSettings: sanitizeControlsSettings(nextSettings),
              })
            }
            onPlayAgain={handleStartCombat}
            onExit={handleExitCombat}
          />
        ) : activeGameState === 'LOBBY' ? (
          <LobbyHub
            arenaMode={activeArenaMode}
            combatFormat={activeCombatFormat}
            combatMapId={activeCombatMapId}
            selectedMode={activeMode}
            difficulty={activeDifficulty}
            botPower={activeBotPower}
            totalRounds={activeTotalRounds}
            players={activePlayers}
            profile={profile}
            tabletopFlip={tabletopFlip}
            muted={muted}
            isRemote={isRemote}
            isHost={isHost}
            myPlayerId={myPlayerId}
            roomSnapshot={remoteSnapshot}
            roomConnecting={room.connecting}
            roomError={room.error}
            announcement={announcement}
            onChangeArenaMode={(m) => {
              if (isRemote) room.updateConfig({ arenaMode: m });
              else setArenaMode(m);
            }}
            onChangeCombatFormat={(fmt) => {
              if (isRemote) room.updateConfig({ combatFormat: fmt });
              else setCombatFormat(fmt);
            }}
            onChangeCombatMap={(mapId) => {
              if (isRemote) room.updateConfig({ combatMapId: mapId });
              else setCombatMapId(mapId);
            }}
            onStartCombat={handleStartCombat}
            onSelectMode={(m) => {
              if (isRemote) room.updateConfig({ selectedMode: m });
              else setSelectedMode(m);
            }}
            onSelectDifficulty={(d) => {
              const defaultBp = d === 'easy' ? 45 : d === 'hard' ? 125 : 90;
              if (isRemote) {
                room.updateConfig({ difficulty: d, botPower: defaultBp });
              } else {
                setDifficulty(d);
                setBotPower(defaultBp);
              }
            }}
            onSelectBotPower={(bp) => {
              const clamped = Math.max(20, Math.min(150, Math.round(bp)));
              const inferredDiff: DifficultyLevel =
                clamped <= 55 ? 'easy' : clamped >= 110 ? 'hard' : 'medium';
              if (isRemote) {
                room.updateConfig({ botPower: clamped, difficulty: inferredDiff });
              } else {
                setBotPower(clamped);
                setDifficulty(inferredDiff);
              }
            }}
            onSelectRounds={(r) => {
              if (isRemote) room.updateConfig({ totalRounds: r });
              else setTotalRounds(r);
            }}
            onStartGame={handleStartPartyGame}
            onSeatClick={handlePadPress}
            onToggleTabletop={() => setTabletopFlip((v) => !v)}
            onToggleMute={handleToggleMute}
            onOpenShop={(tab = 'characters') => {
              setShopTab(tab);
              setShopOpen(true);
            }}
            onCreateRoom={() => room.createRoom(roomIdentity)}
            onJoinRoom={(code) => room.joinRoom(code, roomIdentity)}
            onLeaveRoom={room.leaveRoom}
            serverAccount={serverAccount}
            unreadMailCount={unreadMailCount}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenMailbox={() => setMailboxOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenAdmin={() => setAdminModalOpen(true)}
            onUpdateProfile={persistProfile}
            onRefreshAccount={refreshMyServerAccount}
            onlineRooms={room.onlineRooms}
            micActive={room.micActive}
            micLevel={room.micLevel}
            speakerEnabled={room.speakerEnabled}
            speakingSeats={room.speakingSeats}
            micError={room.micError}
            onToggleMic={room.toggleMic}
            onToggleSpeaker={room.toggleSpeaker}
            onRefreshOnlineRooms={room.refreshOnlineRooms}
          />
        ) : (
        <>
          {activePlayers.map((p) => {
            const seatMeta = remoteSnapshot?.seats[p.id];
            return (
              <CornerPad
                key={p.id}
                player={p}
                gameState={activeGameState}
                tabletopFlip={tabletopFlip}
                isRemote={isRemote}
                isMine={isRemote ? room.mySeatId === p.id : p.id === 1}
                isConnected={seatMeta ? seatMeta.connected : true}
                isHostSeat={seatMeta ? seatMeta.isHost : p.id === 1}
                onPress={handlePadPress}
              />
            );
          })}

          <CenterStage
            gameState={activeGameState}
            totalRounds={activeTotalRounds}
            roundNumber={activeRoundNumber}
            countdownValue={activeCountdown}
            round={activeRound}
            slideIndex={activeSlideIndex}
            resultBanner={activeBanner}
            players={activePlayers}
            profile={profile}
            lastReward={lastReward}
            tabletopFlip={tabletopFlip}
            muted={muted}
            isRemote={isRemote}
            isHost={isHost}
            onStartGame={handleStartPartyGame}
            onNextRound={handleNextRound}
            onReturnLobby={handleReturnLobby}
            onToggleTabletop={() => setTabletopFlip((v) => !v)}
            onToggleMute={handleToggleMute}
          />
        </>
      )}

      {shopOpen && (
        <ShopAndEvolutionModal
          profile={profile}
          initialTab={shopTab}
          onClose={() => setShopOpen(false)}
          onBuyOrEquipCharacter={handleBuyOrEquipCharacter}
          onBuyOrEquipOutfit={handleBuyOrEquipOutfit}
          onBuyOrEquipPadSkin={handleBuyOrEquipPadSkin}
          onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
          onBuyOrEquipWeaponSkin={handleBuyOrEquipWeaponSkin}
          onClaimDaily={handleClaimDaily}
          onClaimQuest={handleClaimQuest}
        />
      )}

      {authModalOpen && (
        <PlayerAuthModal
          initialEmail={serverAccount?.email}
          signedInPlayerId={serverAccount?.playerId}
          currentAccount={serverAccount}
          onClose={() => setAuthModalOpen(false)}
          onRegister={handleRegisterPlayer}
          onLoginById={handleLoginById}
          onLinkEmail={handleLinkEmail}
          onGoogleAuth={handleGoogleAuth}
          onLogout={handleLogoutPlayer}
        />
      )}

      {mailboxOpen && (
        <MailboxModal
          account={serverAccount}
          mail={mailItems}
          onClose={() => setMailboxOpen(false)}
          onOpenAuth={() => setAuthModalOpen(true)}
          onClaimMail={handleClaimMail}
          onClaimAll={handleClaimAllMail}
          onSendGift={handleSendGiftMail}
        />
      )}

        {settingsOpen && (
          <SettingsModal
            settings={controlsSettings}
            muted={muted}
            onToggleMute={handleToggleMute}
            onSave={handleSaveControlsSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {adminModalOpen && (
          <AdminModal
            onClose={() => setAdminModalOpen(false)}
            onGiftSent={() => {
              refreshMyServerAccount();
              refreshAnnouncement();
            }}
          />
        )}
      </div>
    </ViewportProvider>
  );
}
