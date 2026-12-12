import { useState } from 'react';
import {
  Check,
  Coins,
  Crosshair,
  Gem,
  Gift,
  Palette,
  Shirt,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CHARACTERS_CATALOG,
  OUTFITS_CATALOG,
  PAD_SKINS_CATALOG,
  QUESTS_CATALOG,
  WEAPONS_CATALOG,
  WEAPON_SKINS_CATALOG,
  calculateRankPoints,
  getRankInfo,
  xpNeededForLevel,
} from '../data/progression';
import type {
  CharacterId,
  OutfitId,
  PadSkinId,
  PlayerProfile,
  WeaponId,
  WeaponSkinId,
} from '../types/game';
import { AmoAvatar } from './AmoAvatar';

interface ShopAndEvolutionModalProps {
  profile: PlayerProfile;
  initialTab?: 'characters' | 'skins' | 'earn';
  onClose: () => void;
  onBuyOrEquipCharacter: (id: CharacterId) => void;
  onBuyOrEquipOutfit: (id: OutfitId) => void;
  onBuyOrEquipPadSkin: (id: PadSkinId) => void;
  onBuyOrEquipWeapon: (id: WeaponId) => void;
  onBuyOrEquipWeaponSkin: (id: WeaponSkinId) => void;
  onClaimDaily: () => void;
  onClaimQuest: (questId: string) => void;
}

export function ShopAndEvolutionModal({
  profile,
  initialTab = 'characters',
  onClose,
  onBuyOrEquipCharacter,
  onBuyOrEquipOutfit,
  onBuyOrEquipPadSkin,
  onBuyOrEquipWeapon,
  onBuyOrEquipWeaponSkin,
  onClaimDaily,
  onClaimQuest,
}: ShopAndEvolutionModalProps) {
  const [tab, setTab] = useState<'characters' | 'skins' | 'earn'>(initialTab);
  const [notice, setNotice] = useState<string | null>(null);

  const rp = calculateRankPoints(profile);
  const rankInfo = getRankInfo(rp);
  const xpRequired = xpNeededForLevel(profile.level);
  const xpPct = Math.min(100, Math.round((profile.xp / xpRequired) * 100));

  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyClaimed = profile.lastDailyClaim === todayStr;

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2200);
  };

  const canAfford = (coins: number, gems: number) =>
    profile.coins >= coins && profile.gems >= gems;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-title"
      className="fixed inset-0 z-50 bg-[#030612] flex items-stretch justify-stretch p-0"
    >
      <div className="w-full h-full bg-gradient-to-b from-[#071329] via-[#040a1a] to-[#030612] text-slate-100 flex flex-col overflow-hidden">
        {/* Header with Wallet, Diamond Tier & Level */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-l from-[#0b1c3d] via-[#071329] to-[#040a1a] border-b border-cyan-500/25 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3">
            <AmoAvatar
              characterId={profile.equippedCharacter}
              outfitId={profile.equippedOutfit}
              sizeClass="w-10 h-10 sm:w-12 sm:h-12"
            />
            <div>
              <h2
                id="shop-title"
                className="font-display font-black text-base sm:text-xl text-white"
              >
                الخزنة ومتجر الأسلحة والملابس
              </h2>
              <div className="flex items-center gap-2 text-xs font-bold mt-0.5">
                <span className="text-cyan-300">
                  {rankInfo.emblem} المستوى {rankInfo.name}
                </span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="font-mono-num text-emerald-300">الليفل {profile.level}</span>
                <span className="hidden sm:inline-block w-20 h-1.5 rounded-full bg-[#030612] overflow-hidden border border-cyan-500/30">
                  <span className="block h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${xpPct}%` }} />
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#030612] px-2.5 sm:px-3 py-1.5 rounded-xl border border-emerald-400/40 text-xs sm:text-sm font-mono-num font-black text-emerald-300">
              <Coins className="w-4 h-4 text-emerald-400" />
              <span>{profile.coins.toLocaleString('ar-EG')}</span>
            </div>

            <div className="flex items-center gap-1.5 bg-[#030612] px-2.5 sm:px-3 py-1.5 rounded-xl border border-cyan-400/45 text-xs sm:text-sm font-mono-num font-black text-cyan-300 shadow-[0_0_12px_rgba(0,229,255,0.2)]">
              <Gem className="w-4 h-4 text-cyan-300" />
              <span>{profile.gems.toLocaleString('ar-EG')}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع إلى اللوبي"
              className="h-9 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border-2 border-cyan-400/75 text-cyan-200 hover:text-white flex items-center justify-center gap-1.5 text-xs font-black font-display cursor-pointer transition-all active:scale-95"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
              <span>رجوع</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Civilization tab completely removed) */}
        <div className="px-3 sm:px-6 py-2.5 bg-[#050c1f] border-b border-cyan-500/20 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'characters' as const, label: 'الشخصيات', icon: UserCheck },
            { id: 'skins' as const, label: 'الموضة والأسلحة والسكينات', icon: Shirt },
            { id: 'earn' as const, label: 'جمع النقود والمهام', icon: Gift },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-display font-black flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-[0_0_16px_rgba(0,229,255,0.35)]'
                    : 'bg-[#0b1c3d] text-slate-300 border border-cyan-500/25 hover:border-cyan-400/60 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>

        {notice && (
          <div className="mx-4 sm:mx-6 mt-3 px-4 py-2 rounded-xl bg-rose-950/90 border border-rose-500/60 text-rose-200 text-xs font-bold">
            {notice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* TAB 1: CHARACTERS */}
          {tab === 'characters' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {CHARACTERS_CATALOG.map((char) => {
                const unlocked = profile.unlockedCharacters.includes(char.id);
                const equipped = profile.equippedCharacter === char.id;
                const affordable = canAfford(char.costCoins, char.costGems);

                return (
                  <div
                    key={char.id}
                    className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                      equipped
                        ? 'bg-gradient-to-br from-cyan-950/70 to-[#0b1c3d] border-cyan-400 ring-1 ring-cyan-400/50 shadow-[0_0_20px_rgba(0,229,255,0.2)]'
                        : 'bg-[#071329]/90 border-cyan-500/20 hover:border-cyan-400/45'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <AmoAvatar
                        characterId={char.id}
                        outfitId={equipped ? profile.equippedOutfit : 'classic'}
                        sizeClass="w-16 h-16"
                      />
                      <div className="min-w-0">
                        <h3 className="font-display font-black text-sm text-white truncate">
                          {char.name}
                        </h3>
                        <p className="text-xs text-slate-300">{char.title}</p>
                        <p className="text-[11px] text-cyan-300 font-bold mt-0.5">
                          {char.eraHint}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!unlocked && !affordable) {
                          flashNotice('رصيدك من النقود أو الجواهر غير كافٍ بعد!');
                          return;
                        }
                        onBuyOrEquipCharacter(char.id);
                      }}
                      className={`min-h-[40px] w-full px-3 py-1.5 rounded-xl text-xs font-display font-black flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        equipped
                          ? 'bg-emerald-500 text-slate-950'
                          : unlocked
                          ? 'bg-[#0b1c3d] hover:bg-slate-800 text-white border border-cyan-500/35'
                          : affordable
                          ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                          : 'bg-[#030612] text-slate-500 border border-slate-800'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>مُختارة حالياً</span>
                        </>
                      ) : unlocked ? (
                        <span>اختيار الشخصية</span>
                      ) : (
                        <>
                          <span>شراء:</span>
                          {char.costCoins > 0 && (
                            <span className="inline-flex items-center gap-0.5 font-mono-num">
                              {char.costCoins} <Coins className="w-3.5 h-3.5" />
                            </span>
                          )}
                          {char.costGems > 0 && (
                            <span className="inline-flex items-center gap-0.5 font-mono-num">
                              {char.costGems} <Gem className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: OUTFITS, WEAPONS WITH STAT BARS, WEAPON SKINS & PAD SKINS */}
          {tab === 'skins' && (
            <div className="flex flex-col gap-6">
              {/* Outfits */}
              <div>
                <h3 className="font-display font-black text-sm text-cyan-300 mb-2.5 flex items-center gap-1.5">
                  <Shirt className="w-4 h-4 text-cyan-400" />
                  <span>الموضة والأزياء ثلاثية الأبعاد</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {OUTFITS_CATALOG.map((outfit) => {
                    const unlocked = profile.unlockedOutfits.includes(outfit.id);
                    const equipped = profile.equippedOutfit === outfit.id;
                    const affordable = canAfford(outfit.costCoins, outfit.costGems);

                    return (
                      <div
                        key={outfit.id}
                        className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 ${
                          equipped
                            ? 'bg-gradient-to-br from-cyan-950/70 to-[#0b1c3d] border-cyan-400'
                            : 'bg-[#071329]/90 border-cyan-500/20'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <AmoAvatar
                            characterId={profile.equippedCharacter}
                            outfitId={outfit.id}
                            sizeClass="w-14 h-14"
                          />
                          <div className="min-w-0">
                            <h4 className="font-display font-bold text-xs sm:text-sm text-white truncate">
                              {outfit.name}
                            </h4>
                            <p className="text-[11px] text-slate-400 leading-snug">{outfit.desc}</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (!unlocked && !affordable) {
                              flashNotice('اجمع المزيد من النقود أو الجواهر لشراء هذا الزي!');
                              return;
                            }
                            onBuyOrEquipOutfit(outfit.id);
                          }}
                          className={`min-h-[36px] w-full px-3 py-1 rounded-xl text-xs font-display font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : unlocked
                              ? 'bg-[#0b1c3d] text-white hover:bg-slate-800 border border-cyan-500/30'
                              : affordable
                              ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                              : 'bg-[#030612] text-slate-500 border border-slate-800'
                          }`}
                        >
                          {equipped ? (
                            <span>مُجهّز على شخصيتك</span>
                          ) : unlocked ? (
                            <span>ارتداء الشكل</span>
                          ) : (
                            <>
                              {outfit.costCoins > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num">
                                  {outfit.costCoins} <Coins className="w-3 h-3" />
                                </span>
                              )}
                              {outfit.costGems > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num">
                                  {outfit.costGems} <Gem className="w-3 h-3" />
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Combat Weapons */}
              <div>
                <h3 className="font-display font-black text-sm text-rose-300 mb-2.5 flex items-center gap-1.5">
                  <Crosshair className="w-4 h-4 text-rose-400" />
                  <span>مستودع الأسلحة (تحليل القوة والمدى)</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {WEAPONS_CATALOG.map((weapon) => {
                    const unlocked = (profile.unlockedWeapons ?? ['pistol']).includes(weapon.id);
                    const equipped = profile.equippedWeapon === weapon.id;
                    const affordable = canAfford(weapon.costCoins, weapon.costGems);
                    const dmgPct = Math.min(100, Math.round((weapon.headDmg / 150) * 100));
                    const rofPct = Math.min(100, Math.round((1000 / Math.max(85, weapon.fireIntervalMs) / 10.5) * 100));
                    const rangePct = Math.min(100, Math.round((weapon.rangePx / 900) * 100));
                    const magPct = Math.min(100, Math.round((weapon.magSize / 75) * 100));

                    return (
                      <div
                        key={weapon.id}
                        className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-2.5 ${
                          equipped
                            ? 'bg-gradient-to-br from-cyan-950/70 to-[#0b1c3d] border-cyan-400'
                            : 'bg-[#071329]/90 border-cyan-500/20'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-display font-black text-sm text-white">
                                {weapon.name}
                              </h4>
                              <p className="text-[11px] text-slate-400 mt-0.5">{weapon.desc}</p>
                            </div>
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/40"
                              style={{ backgroundColor: weapon.bulletColor }}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2.5 text-[10px]">
                            <div>
                              <div className="flex justify-between text-slate-300 font-bold mb-0.5">
                                <span>ضرر الرأس</span>
                                <span className="font-mono-num text-rose-300">{weapon.headDmg}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#030612] overflow-hidden">
                                <div className="h-full bg-rose-500" style={{ width: `${dmgPct}%` }} />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between text-slate-300 font-bold mb-0.5">
                                <span>معدل الإطلاق</span>
                                <span className="font-mono-num text-emerald-300">{rofPct}%</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#030612] overflow-hidden">
                                <div className="h-full bg-emerald-400" style={{ width: `${rofPct}%` }} />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between text-slate-300 font-bold mb-0.5">
                                <span>المدى</span>
                                <span className="font-mono-num text-cyan-300">{weapon.rangePx}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#030612] overflow-hidden">
                                <div className="h-full bg-cyan-400" style={{ width: `${rangePct}%` }} />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between text-slate-300 font-bold mb-0.5">
                                <span>المخزن</span>
                                <span className="font-mono-num text-violet-300">{weapon.magSize}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#030612] overflow-hidden">
                                <div className="h-full bg-violet-400" style={{ width: `${magPct}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (!unlocked && !affordable) {
                              flashNotice('رصيدك لا يكفي لشراء هذا السلاح!');
                              return;
                            }
                            onBuyOrEquipWeapon(weapon.id);
                          }}
                          className={`min-h-[38px] w-full px-3 py-1 rounded-xl text-xs font-display font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : unlocked
                              ? 'bg-[#0b1c3d] text-white hover:bg-slate-800 border border-cyan-500/30'
                              : affordable
                              ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                              : 'bg-[#030612] text-slate-500 border border-slate-800'
                          }`}
                        >
                          {equipped ? (
                            <span>تم التزويد ✓</span>
                          ) : unlocked ? (
                            <span>تجهيز السلاح</span>
                          ) : (
                            <>
                              {weapon.costCoins > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num">
                                  {weapon.costCoins} <Coins className="w-3 h-3" />
                                </span>
                              )}
                              {weapon.costGems > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num">
                                  {weapon.costGems} <Gem className="w-3 h-3" />
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Colored Weapon Skins & Beams */}
              <div>
                <h3 className="font-display font-black text-sm text-cyan-300 mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <span>سكينات الأسلحة والشعاع الليزري</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {WEAPON_SKINS_CATALOG.map((skin) => {
                    const unlocked = (profile.unlockedWeaponSkins ?? ['default', 'cyber_neon']).includes(skin.id);
                    const equipped = (profile.equippedWeaponSkin ?? 'cyber_neon') === skin.id;
                    const affordable = canAfford(skin.costCoins, skin.costGems);

                    return (
                      <div
                        key={skin.id}
                        className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 ${
                          equipped ? 'bg-cyan-950/60 border-cyan-400' : 'bg-[#071329]/90 border-cyan-500/20'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-12 h-10 rounded-xl border border-white/25 shrink-0 shadow-sm flex items-center justify-center"
                            style={{ background: skin.previewGradient }}
                          >
                            <span
                              className="w-6 h-1 rounded-full"
                              style={{ backgroundColor: skin.beamHex, boxShadow: `0 0 8px ${skin.beamHex}` }}
                            />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-display font-bold text-xs sm:text-sm text-white truncate">
                              {skin.name}
                            </h4>
                            <p className="text-[11px] text-slate-400">{skin.desc}</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (!unlocked && !affordable) {
                              flashNotice('رصيدك لا يكفي لشراء هذا السكين!');
                              return;
                            }
                            onBuyOrEquipWeaponSkin(skin.id);
                          }}
                          className={`min-h-[36px] w-full px-3 py-1 rounded-xl text-xs font-display font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : unlocked
                              ? 'bg-[#0b1c3d] text-white hover:bg-slate-800 border border-cyan-500/30'
                              : affordable
                              ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                              : 'bg-[#030612] text-slate-500 border border-slate-800'
                          }`}
                        >
                          {equipped ? (
                            <span>مُفعّل على السلاح</span>
                          ) : unlocked ? (
                            <span>تفعيل السكين</span>
                          ) : (
                            <>
                              {skin.costCoins > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num">
                                  {skin.costCoins} <Coins className="w-3 h-3" />
                                </span>
                              )}
                              {skin.costGems > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num">
                                  {skin.costGems} <Gem className="w-3 h-3" />
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pad Skins */}
              <div>
                <h3 className="font-display font-black text-sm text-violet-300 mb-2.5 flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-violet-400" />
                  <span>نقوش وسكينات الأزرار</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {PAD_SKINS_CATALOG.map((skin) => {
                    const unlocked = profile.unlockedPadSkins.includes(skin.id);
                    const equipped = profile.equippedPadSkin === skin.id;
                    const affordable = canAfford(skin.costCoins, skin.costGems);

                    return (
                      <div
                        key={skin.id}
                        className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 ${
                          equipped ? 'bg-violet-950/55 border-violet-400' : 'bg-[#071329]/90 border-cyan-500/20'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-12 h-10 rounded-xl border-2 shrink-0 shadow-sm"
                            style={{
                              background: skin.previewGradient,
                              borderColor: skin.borderColor,
                            }}
                          />
                          <div className="min-w-0">
                            <h4 className="font-display font-bold text-xs sm:text-sm text-white truncate">
                              {skin.name}
                            </h4>
                            <p className="text-[11px] text-slate-400">{skin.desc}</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (!unlocked && !affordable) {
                              flashNotice('رصيدك لا يكفي لشراء هذا السكين!');
                              return;
                            }
                            onBuyOrEquipPadSkin(skin.id);
                          }}
                          className={`min-h-[36px] w-full px-3 py-1 rounded-xl text-xs font-display font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : unlocked
                              ? 'bg-[#0b1c3d] text-white hover:bg-slate-800 border border-cyan-500/30'
                              : affordable
                              ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                              : 'bg-[#030612] text-slate-500 border border-slate-800'
                          }`}
                        >
                          {equipped ? (
                            <span>مُفعّل</span>
                          ) : unlocked ? (
                            <span>تفعيل السكين</span>
                          ) : (
                            <>
                              {skin.costCoins > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num">
                                  {skin.costCoins} <Coins className="w-3 h-3" />
                                </span>
                              )}
                              {skin.costGems > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num">
                                  {skin.costGems} <Gem className="w-3 h-3" />
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EARN COINS & QUESTS */}
          {tab === 'earn' && (
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-2xl bg-gradient-to-l from-cyan-950/60 to-[#071329] border border-cyan-400/40 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-2xl shrink-0">
                    🎁
                  </div>
                  <div>
                    <h3 className="font-display font-black text-sm sm:text-base text-white">
                      صندوق المكافأة اليومية
                    </h3>
                    <p className="text-xs text-cyan-300 mt-0.5">
                      احصل على +١٥٠ عملة ذهبية و +٣ جواهر مجاناً كل يوم!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={dailyClaimed}
                  onClick={onClaimDaily}
                  className={`min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-display font-black shrink-0 cursor-pointer ${
                    dailyClaimed
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40 cursor-default'
                      : 'bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 shadow-sm'
                  }`}
                >
                  {dailyClaimed ? 'تم الاستلام اليوم ✓' : 'استلام الهدية الآن'}
                </button>
              </div>

              <div>
                <h3 className="font-display font-bold text-sm text-cyan-300 mb-2">
                  مهام جمع النقود والجواهر
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUESTS_CATALOG.map((q) => {
                    const currentVal = (profile[q.metric] ?? 0) as number;
                    const done = currentVal >= q.target;
                    const claimed = profile.claimedQuestIds.includes(q.id);

                    return (
                      <div
                        key={q.id}
                        className="p-3.5 rounded-2xl bg-[#071329] border border-cyan-500/20 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-display font-bold text-sm text-white">
                              {q.title}
                            </h4>
                            <span className="font-mono-num text-xs font-bold text-cyan-300">
                              {Math.min(currentVal, q.target)} / {q.target}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{q.desc}</p>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-mono-num font-bold text-emerald-300">
                            <span className="inline-flex items-center gap-0.5">
                              +{q.rewardCoins} <Coins className="w-3.5 h-3.5" />
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-cyan-300">
                              +{q.rewardGems} <Gem className="w-3.5 h-3.5" />
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={!done || claimed}
                            onClick={() => onClaimQuest(q.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-display font-black cursor-pointer ${
                              claimed
                                ? 'bg-emerald-950 text-emerald-300 cursor-default'
                                : done
                                ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                                : 'bg-[#0b1c3d] text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {claimed ? 'تم الاستلام' : done ? 'استلام' : 'قيد التقدم'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
