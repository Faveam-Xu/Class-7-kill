import React, { useRef, useState } from 'react';
import {
  AlignCenterVertical,
  AlignLeft,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  Copy,
  ImagePlus,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ARTWORK_PRESETS,
  CARD_FRAME_STYLES,
  FACTION_LIST,
  FACTION_THEMES,
  FONT_OPTION_LIST,
  PREFIX_BADGE_OPTIONS,
  QUICK_INSERT_TOKENS,
  SKILL_TAGS,
} from '../data/presets';
import type {
  CardFontId,
  CardSkill,
  CardTypography,
  FactionId,
  GeneralCardData,
  ImageTransform,
  SkillHorizontalAlign,
  SkillTagType,
  SkillVerticalAlign,
} from '../types/card';
import type { StageMode } from './CardStage';

type EditorTab = 'identity' | 'artwork' | 'skills' | 'layout';

interface EditorPanelProps {
  card: GeneralCardData;
  stageMode: StageMode;
  onStageModeChange: (mode: StageMode) => void;
  onChangeCard: (updater: (prev: GeneralCardData) => GeneralCardData) => void;
  onResetTransform: () => void;
}

export function EditorPanel({
  card,
  stageMode,
  onStageModeChange,
  onChangeCard,
  onResetTransform,
}: EditorPanelProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('identity');
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const activeTransform: ImageTransform =
    stageMode === 'ingame'
      ? card.inGameImageTransform ?? card.imageTransform
      : card.imageTransform;

  const updateField = <K extends keyof GeneralCardData>(
    key: K,
    value: GeneralCardData[K]
  ) => {
    onChangeCard((prev) => ({ ...prev, [key]: value, updatedAt: Date.now() }));
  };

  const updateTransform = (partial: Partial<ImageTransform>) => {
    if (stageMode === 'ingame') {
      onChangeCard((prev) => ({
        ...prev,
        inGameImageTransform: {
          ...(prev.inGameImageTransform ?? prev.imageTransform),
          ...partial,
        },
        updatedAt: Date.now(),
      }));
    } else {
      onChangeCard((prev) => ({
        ...prev,
        imageTransform: { ...prev.imageTransform, ...partial },
        updatedAt: Date.now(),
      }));
    }
  };

  const handleCopyOtherTransform = () => {
    if (stageMode === 'ingame') {
      onChangeCard((prev) => ({
        ...prev,
        inGameImageTransform: { ...prev.imageTransform },
        updatedAt: Date.now(),
      }));
    } else {
      onChangeCard((prev) => ({
        ...prev,
        imageTransform: { ...(prev.inGameImageTransform ?? prev.imageTransform) },
        updatedAt: Date.now(),
      }));
    }
  };

  const updateTypography = (partial: Partial<CardTypography>) => {
    onChangeCard((prev) => ({
      ...prev,
      typography: { ...prev.typography, ...partial },
      updatedAt: Date.now(),
    }));
  };

  const handleFactionSelect = (faction: FactionId) => {
    onChangeCard((prev) => {
      const nextStyle =
        faction === 'shen'
          ? 'shen'
          : prev.cardStyle === 'shen'
          ? 'classic'
          : prev.cardStyle;
      return {
        ...prev,
        faction,
        cardStyle: nextStyle,
        dualFaction: prev.dualFaction === faction ? '' : prev.dualFaction,
        updatedAt: Date.now(),
      };
    });
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('请上传 PNG、JPG 或 WEBP 格式的图片文件。');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('图片大小请控制在 15MB 以内。');
      return;
    }
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeCard((prev) => ({
          ...prev,
          imageUrl: reader.result as string,
          imageTransform: {
            ...prev.imageTransform,
            x: 0,
            y: 0,
            scale: 1,
            rotation: 0,
          },
          inGameImageTransform: {
            ...(prev.inGameImageTransform ?? prev.imageTransform),
            x: 0,
            y: 0,
            scale: 1,
            rotation: 0,
          },
          updatedAt: Date.now(),
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddSkill = () => {
    if (card.skills.length >= 4) return;
    const newSkill: CardSkill = {
      id: `sk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: '新技能',
      tag: 'none',
      description: '出牌阶段限一次，你可以摸一张牌。',
    };
    onChangeCard((prev) => ({
      ...prev,
      skills: [...prev.skills, newSkill],
      updatedAt: Date.now(),
    }));
  };

  const handleUpdateSkill = (id: string, partial: Partial<CardSkill>) => {
    onChangeCard((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.id === id ? { ...s, ...partial } : s)),
      updatedAt: Date.now(),
    }));
  };

  const handleDeleteSkill = (id: string) => {
    onChangeCard((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s.id !== id),
      updatedAt: Date.now(),
    }));
  };

  const handleMoveSkill = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= card.skills.length) return;
    onChangeCard((prev) => {
      const next = [...prev.skills];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, skills: next, updatedAt: Date.now() };
    });
  };

  const handleInsertToken = (skillId: string, token: string) => {
    const el = textareaRefs.current[skillId];
    const targetSkill = card.skills.find((s) => s.id === skillId);
    if (!targetSkill) return;

    if (el) {
      const start = el.selectionStart ?? targetSkill.description.length;
      const end = el.selectionEnd ?? targetSkill.description.length;
      const nextDesc =
        targetSkill.description.slice(0, start) +
        token +
        targetSkill.description.slice(end);
      handleUpdateSkill(skillId, { description: nextDesc });
      requestAnimationFrame(() => {
        el.focus();
        const pos = start + token.length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      handleUpdateSkill(skillId, {
        description: targetSkill.description + token,
      });
    }
  };

  const adjustMaxHp = (delta: number) => {
    const nextMax = Math.max(1, Math.min(10, Number((card.maxHp + delta).toFixed(1))));
    const syncHp = card.hp === card.maxHp ? nextMax : Math.min(card.hp, nextMax);
    onChangeCard((prev) => ({
      ...prev,
      maxHp: nextMax,
      hp: Math.max(0, syncHp),
      updatedAt: Date.now(),
    }));
  };

  const adjustHp = (delta: number) => {
    const nextHp = Math.max(
      0,
      Math.min(card.maxHp, Number((card.hp + delta).toFixed(1)))
    );
    updateField('hp', nextHp);
  };

  const tabs: Array<{ id: EditorTab; label: string }> = [
    { id: 'identity', label: '基础信息' },
    { id: 'artwork', label: '插画构图' },
    { id: 'skills', label: `技能档案 (${card.skills.length})` },
    { id: 'layout', label: '字体外观' },
  ];

  return (
    <aside
      aria-label="武将牌参数工坊"
      className="flex flex-col bg-[#16181c] border-t lg:border-t-0 lg:border-l border-white/8 lg:h-[calc(100vh-65px)]"
    >
      {/* Segmented Tab Bar */}
      <div className="px-5 pt-4 pb-3 border-b border-white/8 shrink-0">
        <div
          role="tablist"
          aria-label="参数分区"
          className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#111215] border border-white/6"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#252830] text-[#f5dda0] shadow-sm'
                    : 'text-[#9d9990] hover:text-[#e6e1d6]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Editor Content */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {/* ================= TAB 1: 基础信息 ================= */}
        {activeTab === 'identity' && (
          <>
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#ece7dc]">武将名号</h2>
              <div className="grid grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="block text-xs text-[#9d9990]">武将姓名</span>
                  <input
                    type="text"
                    maxLength={6}
                    value={card.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="例如：赵云"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] placeholder:text-[#66635c] focus:outline-none focus:border-[#c8a253]/70 transition-colors"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="block text-xs text-[#9d9990]">武将称号</span>
                  <input
                    type="text"
                    maxLength={10}
                    value={card.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    placeholder="例如：少年将军"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] placeholder:text-[#66635c] focus:outline-none focus:border-[#c8a253]/70 transition-colors"
                  />
                </label>
              </div>

              {/* Prefix Badge */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#9d9990]">版本前缀印章</span>
                  <input
                    type="text"
                    maxLength={2}
                    value={card.prefixBadge}
                    onChange={(e) => updateField('prefixBadge', e.target.value)}
                    placeholder="自定义"
                    className="w-20 px-2 py-1 text-xs text-center rounded-md bg-[#111215] border border-white/10 text-[#f3efe6] placeholder:text-[#66635c] focus:outline-none focus:border-[#c8a253]/70"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PREFIX_BADGE_OPTIONS.map((opt) => {
                    const active = card.prefixBadge === opt;
                    return (
                      <button
                        key={opt || 'none'}
                        type="button"
                        onClick={() => updateField('prefixBadge', opt)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#c8a253]/20 border-[#c8a253] text-[#f5dda0]'
                            : 'bg-[#111215] border-white/8 text-[#a39f96] hover:border-white/20 hover:text-white'
                        }`}
                      >
                        {opt || '无前缀'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="border-t border-white/8" />

            {/* Faction Selector */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#ece7dc]">所属势力</h2>
                <span className="text-xs text-[#8a867e]">
                  {FACTION_THEMES[card.faction].fullName}
                  {card.dualFaction
                    ? ` · 双势力 ${FACTION_THEMES[card.dualFaction].label}`
                    : ''}
                </span>
              </div>

              <div className="grid grid-cols-6 gap-2">
                {FACTION_LIST.map((fId) => {
                  const theme = FACTION_THEMES[fId];
                  const active = card.faction === fId;
                  return (
                    <button
                      key={fId}
                      type="button"
                      onClick={() => handleFactionSelect(fId)}
                      className={`flex flex-col items-center justify-center py-2.5 rounded-lg border transition-all cursor-pointer ${
                        active
                          ? 'border-[#e5c16c] ring-1 ring-[#e5c16c]/50 text-white'
                          : 'border-white/10 text-[#d4cfc4] hover:border-white/30'
                      }`}
                      style={{
                        background: active
                          ? `linear-gradient(180deg, ${theme.primaryLight} 0%, ${theme.primaryDark} 100%)`
                          : `linear-gradient(180deg, ${theme.primary}55 0%, #14161a 100%)`,
                      }}
                    >
                      <span className="font-brush text-xl leading-none">{theme.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="block space-y-1.5">
                  <span className="block text-xs text-[#9d9990]">副势力（国战双势力）</span>
                  <select
                    value={card.dualFaction}
                    onChange={(e) =>
                      updateField('dualFaction', e.target.value as FactionId | '')
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] focus:outline-none focus:border-[#c8a253]/70"
                  >
                    <option value="">单势力（默认）</option>
                    {FACTION_LIST.filter((f) => f !== card.faction).map((f) => (
                      <option key={f} value={f}>
                        兼属 · {FACTION_THEMES[f].fullName}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={() => updateField('isLord', !card.isLord)}
                    className={`w-full px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      card.isLord
                        ? 'bg-[#c8a253]/20 border-[#c8a253] text-[#fae3a7]'
                        : 'bg-[#111215] border-white/10 text-[#a39f96] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {card.isLord ? '主公金框：已开启' : '主公金框：关闭'}
                  </button>
                </div>
              </div>
            </div>

            <div className="border-t border-white/8" />

            {/* HP Magatama & Armor */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#ece7dc]">体力勾玉与护甲</h2>
                <span className="text-xs text-[#8a867e] font-mono-tabular">
                  {card.hp} / {card.maxHp} 体力
                  {card.armor > 0 ? ` · ${card.armor} 护甲` : ''}
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between py-1">
                  <div>
                    <div className="text-xs font-medium text-[#e6e1d6]">体力上限</div>
                    <div className="text-[11px] text-[#807c74]">支持 0.5 阴阳鱼半血</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustMaxHp(-1)}
                      aria-label="减少1点体力上限"
                      className="w-8 h-8 flex items-center justify-center rounded-md bg-[#111215] border border-white/10 text-[#d4cfc4] hover:border-white/25 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustMaxHp(-0.5)}
                      className="px-2 h-8 text-[11px] font-mono-tabular rounded-md bg-[#111215] border border-white/10 text-[#a39f96] hover:text-white cursor-pointer"
                    >
                      -0.5
                    </button>
                    <span className="w-10 text-center text-sm font-semibold font-mono-tabular text-[#f5dda0]">
                      {card.maxHp}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustMaxHp(0.5)}
                      className="px-2 h-8 text-[11px] font-mono-tabular rounded-md bg-[#111215] border border-white/10 text-[#a39f96] hover:text-white cursor-pointer"
                    >
                      +0.5
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustMaxHp(1)}
                      aria-label="增加1点体力上限"
                      className="w-8 h-8 flex items-center justify-center rounded-md bg-[#111215] border border-white/10 text-[#d4cfc4] hover:border-white/25 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <div>
                    <div className="text-xs font-medium text-[#e6e1d6]">初始体力值</div>
                    <div className="text-[11px] text-[#807c74]">低于上限时显示空心勾玉</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustHp(-1)}
                      aria-label="减少1点初始体力"
                      className="w-8 h-8 flex items-center justify-center rounded-md bg-[#111215] border border-white/10 text-[#d4cfc4] hover:border-white/25 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustHp(-0.5)}
                      className="px-2 h-8 text-[11px] font-mono-tabular rounded-md bg-[#111215] border border-white/10 text-[#a39f96] hover:text-white cursor-pointer"
                    >
                      -0.5
                    </button>
                    <span className="w-10 text-center text-sm font-semibold font-mono-tabular text-[#f3efe6]">
                      {card.hp}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustHp(0.5)}
                      className="px-2 h-8 text-[11px] font-mono-tabular rounded-md bg-[#111215] border border-white/10 text-[#a39f96] hover:text-white cursor-pointer"
                    >
                      +0.5
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustHp(1)}
                      aria-label="增加1点初始体力"
                      className="w-8 h-8 flex items-center justify-center rounded-md bg-[#111215] border border-white/10 text-[#d4cfc4] hover:border-white/25 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <div>
                    <div className="text-xs font-medium text-[#e6e1d6]">初始护甲值</div>
                    <div className="text-[11px] text-[#807c74]">同步显示于实卡与局内头像框</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateField('armor', Math.max(0, card.armor - 1))}
                      aria-label="减少护甲"
                      className="w-8 h-8 flex items-center justify-center rounded-md bg-[#111215] border border-white/10 text-[#d4cfc4] hover:border-white/25 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-10 text-center text-sm font-semibold font-mono-tabular text-[#d2dff2]">
                      {card.armor}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateField('armor', Math.min(5, card.armor + 1))}
                      aria-label="增加护甲"
                      className="w-8 h-8 flex items-center justify-center rounded-md bg-[#111215] border border-white/10 text-[#d4cfc4] hover:border-white/25 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= TAB 2: 插画构图 ================= */}
        {activeTab === 'artwork' && (
          <>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#ece7dc]">自定义立绘上传</h2>
                <button
                  type="button"
                  onClick={onResetTransform}
                  className="inline-flex items-center gap-1 text-xs text-[#c8a253] hover:text-[#f2d68a] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>居中复原</span>
                </button>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  handleFileUpload(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex flex-col items-center justify-center gap-2 px-4 py-6 rounded-xl border border-dashed transition-colors cursor-pointer ${
                  isDragOver
                    ? 'border-[#c8a253] bg-[#c8a253]/10'
                    : 'border-white/15 bg-[#111215] hover:border-[#c8a253]/50'
                }`}
              >
                <ImagePlus className="w-6 h-6 text-[#c8a253]" />
                <div className="text-xs font-medium text-[#ece7dc]">
                  点击选择或拖拽本地立绘至此
                </div>
                <div className="text-[11px] text-[#807c74]">
                  支持 PNG / JPG / WEBP · 实卡与局内界面同步生效
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleFileUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              {uploadError && (
                <p className="text-xs text-red-400" role="alert">
                  {uploadError}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-medium text-[#9d9990]">工坊内置典藏原画</h3>
              <div className="grid grid-cols-5 gap-2">
                {ARTWORK_PRESETS.map((art) => {
                  const selected = card.imageUrl === art.url;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() =>
                        onChangeCard((prev) => ({
                          ...prev,
                          imageUrl: art.url,
                          imageTransform: {
                            ...prev.imageTransform,
                            x: 16,
                            y: -28,
                            scale: 1.06,
                            rotation: 0,
                          },
                          inGameImageTransform: {
                            ...(prev.inGameImageTransform ?? prev.imageTransform),
                            x: 0,
                            y: -12,
                            scale: 1.04,
                            rotation: 0,
                          },
                          updatedAt: Date.now(),
                        }))
                      }
                      className={`group relative aspect-[3/4] rounded-lg overflow-hidden border transition-all cursor-pointer ${
                        selected
                          ? 'border-[#e5c16c] ring-1 ring-[#e5c16c]/60'
                          : 'border-white/10 hover:border-white/35'
                      }`}
                      title={art.label}
                    >
                      <img
                        src={art.url}
                        alt={art.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-1 py-1">
                        <div className="text-[10px] text-[#f3efe6] truncate text-center">
                          {art.label.split(' · ')[0]}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/8" />

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#ece7dc]">
                    构图与光影微调（独立保存）
                  </h3>
                  <p className="text-[11px] text-[#8a867e] mt-0.5">
                    实卡与局内立绘位置完全独立，调整一侧不影响另一侧
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyOtherTransform}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md bg-[#111215] border border-white/10 text-[#bdb8ac] hover:border-[#c8a253]/50 hover:text-[#f5dda0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title={
                    stageMode === 'card'
                      ? '将局内构图复制到实卡'
                      : '将实卡构图复制到局内'
                  }
                >
                  <Copy className="w-3 h-3" />
                  <span>{stageMode === 'card' ? '同步局内' : '同步实卡'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#111215] border border-white/8">
                <button
                  type="button"
                  onClick={() => onStageModeChange('card')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    stageMode === 'card'
                      ? 'bg-[#c8a253] text-[#14120e] font-semibold'
                      : 'text-[#a39f96] hover:text-white'
                  }`}
                >
                  实卡立绘位置
                </button>
                <button
                  type="button"
                  onClick={() => onStageModeChange('ingame')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    stageMode === 'ingame'
                      ? 'bg-[#c8a253] text-[#14120e] font-semibold'
                      : 'text-[#a39f96] hover:text-white'
                  }`}
                >
                  局内立绘位置
                </button>
              </div>

              {(
                [
                  {
                    key: 'scale',
                    label: '缩放比例',
                    min: 0.5,
                    max: 2.5,
                    step: 0.01,
                    fmt: (v: number) => `${Math.round(v * 100)}%`,
                  },
                  {
                    key: 'x',
                    label: '水平位移 (X)',
                    min: -260,
                    max: 260,
                    step: 1,
                    fmt: (v: number) => `${v} px`,
                  },
                  {
                    key: 'y',
                    label: '垂直位移 (Y)',
                    min: -260,
                    max: 260,
                    step: 1,
                    fmt: (v: number) => `${v} px`,
                  },
                  {
                    key: 'rotation',
                    label: '画面旋转',
                    min: -30,
                    max: 30,
                    step: 0.5,
                    fmt: (v: number) => `${v}°`,
                  },
                  {
                    key: 'brightness',
                    label: '画面亮度',
                    min: 65,
                    max: 135,
                    step: 1,
                    fmt: (v: number) => `${v}%`,
                  },
                  {
                    key: 'contrast',
                    label: '对比度',
                    min: 75,
                    max: 140,
                    step: 1,
                    fmt: (v: number) => `${v}%`,
                  },
                  {
                    key: 'vignette',
                    label: '四周古韵暗角',
                    min: 0,
                    max: 90,
                    step: 1,
                    fmt: (v: number) => `${v}%`,
                  },
                ] as const
              ).map((item) => {
                const value = activeTransform[item.key];
                return (
                  <label key={item.key} className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#b8b3a8]">{item.label}</span>
                      <span className="font-mono-tabular text-[#d8b566]">
                        {item.fmt(value)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={item.min}
                      max={item.max}
                      step={item.step}
                      value={value}
                      onChange={(e) =>
                        updateTransform({ [item.key]: Number(e.target.value) })
                      }
                      className="studio-range w-full"
                    />
                  </label>
                );
              })}
            </div>
          </>
        )}

        {/* ================= TAB 3: 技能档案 ================= */}
        {activeTab === 'skills' && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#ece7dc]">武将技能列表</h2>
                <p className="text-[11px] text-[#8a867e] mt-0.5">
                  支持一键导出完整技能描述与人物背景档案
                </p>
              </div>
              <button
                type="button"
                disabled={card.skills.length >= 4}
                onClick={handleAddSkill}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#c8a253] text-[#14120e] hover:bg-[#d8b566] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>添加技能</span>
              </button>
            </div>

            {/* Quick Skill & Description Alignment Controls */}
            <div className="p-3 rounded-xl bg-[#111215] border border-white/8 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#e6e1d6]">
                  <AlignLeft className="w-3.5 h-3.5 text-[#c8a253]" />
                  <span>技能名与描述对齐</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateTypography({
                      skillHorizontalAlign: 'indent',
                      skillVerticalAlign: 'top',
                      skillPlaqueGap: 10,
                      skillPlaqueOffsetY: 0,
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] text-[#c8a253] hover:text-[#f2d68a] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>一键默认对齐</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'indent', label: '经典缩进' },
                    { id: 'flush', label: '全行齐平' },
                    { id: 'stacked', label: '独立换行' },
                  ] as Array<{ id: SkillHorizontalAlign; label: string }>
                ).map((opt) => {
                  const active = (card.typography.skillHorizontalAlign ?? 'indent') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateTypography({ skillHorizontalAlign: opt.id })}
                      className={`py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#c8a253]/20 border-[#c8a253] text-[#f5dda0] font-semibold'
                          : 'bg-[#16181c] border-white/8 text-[#a39f96] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {(card.typography.skillHorizontalAlign ?? 'indent') !== 'stacked' && (
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'top', label: '顶部对齐', icon: AlignStartVertical },
                      { id: 'middle', label: '垂直居中对齐', icon: AlignCenterVertical },
                    ] as Array<{
                      id: SkillVerticalAlign;
                      label: string;
                      icon: typeof AlignStartVertical;
                    }>
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = (card.typography.skillVerticalAlign ?? 'top') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateTypography({ skillVerticalAlign: opt.id })}
                        className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#c8a253]/20 border-[#c8a253] text-[#f5dda0] font-semibold'
                            : 'bg-[#16181c] border-white/8 text-[#a39f96] hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {card.skills.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-white/12 rounded-xl space-y-2">
                <p className="text-xs text-[#9d9990]">当前暂无技能</p>
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="text-xs text-[#d8b566] hover:underline cursor-pointer"
                >
                  点击添加第一个武将技能
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {card.skills.map((skill, idx) => (
                  <div
                    key={skill.id}
                    className={`space-y-3 ${idx > 0 ? 'pt-5 border-t border-white/8' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#d8b566]">
                        技能 {idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSkill(idx, -1)}
                          aria-label="上移技能"
                          className="p-1.5 rounded-md text-[#9d9990] hover:text-white hover:bg-white/6 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === card.skills.length - 1}
                          onClick={() => handleMoveSkill(idx, 1)}
                          aria-label="下移技能"
                          className="p-1.5 rounded-md text-[#9d9990] hover:text-white hover:bg-white/6 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSkill(skill.id)}
                          aria-label="删除技能"
                          className="p-1.5 rounded-md text-[#9d9990] hover:text-red-400 hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        maxLength={6}
                        value={skill.name}
                        onChange={(e) =>
                          handleUpdateSkill(skill.id, { name: e.target.value })
                        }
                        placeholder="技能名称（如：龙胆）"
                        className="px-3 py-2 text-sm rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] placeholder:text-[#66635c] focus:outline-none focus:border-[#c8a253]/70"
                      />

                      <select
                        value={skill.tag}
                        onChange={(e) =>
                          handleUpdateSkill(skill.id, {
                            tag: e.target.value as SkillTagType,
                          })
                        }
                        className="px-3 py-2 text-xs rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] focus:outline-none focus:border-[#c8a253]/70"
                      >
                        {SKILL_TAGS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {QUICK_INSERT_TOKENS.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => handleInsertToken(skill.id, item.token)}
                          className={`px-2 py-1 text-[11px] rounded bg-[#111215] border border-white/8 hover:border-[#c8a253]/50 transition-colors cursor-pointer ${
                            item.isRed ? 'text-red-400 font-semibold' : 'text-[#c9c4b8]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    <textarea
                      ref={(el) => {
                        textareaRefs.current[skill.id] = el;
                      }}
                      rows={3}
                      value={skill.description}
                      onChange={(e) =>
                        handleUpdateSkill(skill.id, { description: e.target.value })
                      }
                      placeholder="输入技能描述文本，例如：你可以将【杀】当【闪】使用或打出。"
                      className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] placeholder:text-[#66635c] focus:outline-none focus:border-[#c8a253]/70 resize-y"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-white/8" />

            {/* General Bio / Introduction & Quote */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#ece7dc]">人物简介与台词</h3>

              <label className="block space-y-1.5">
                <span className="block text-xs text-[#9d9990]">
                  人物背景介绍（展示于局内武将详情及导出档案）
                </span>
                <textarea
                  rows={3}
                  value={card.bio}
                  onChange={(e) => updateField('bio', e.target.value)}
                  placeholder="输入武将生平事迹、性格特点或设计思路说明..."
                  className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] placeholder:text-[#66635c] focus:outline-none focus:border-[#c8a253]/70 resize-y"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-xs text-[#9d9990]">
                  经典台词 / 发动语音文案（选填）
                </span>
                <input
                  type="text"
                  maxLength={48}
                  value={card.quote}
                  onChange={(e) => updateField('quote', e.target.value)}
                  placeholder="例如：“能进能退，乃真正法器！”"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] placeholder:text-[#66635c] focus:outline-none focus:border-[#c8a253]/70"
                />
              </label>
            </div>
          </>
        )}

        {/* ================= TAB 4: 字体外观 ================= */}
        {activeTab === 'layout' && (
          <>
            {/* Multi-Font Typography Studio */}
            <div className="space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-[#ece7dc]">全卡字体自由设定</h2>
                <p className="text-[11px] text-[#8a867e] mt-0.5">
                  可分别指定姓名、称号、技能名牌与正文字体，实卡与局内界面同步生效
                </p>
              </div>

              {/* 1. General Name Font Visual Grid */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#b8b3a8]">
                  武将姓名字体
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FONT_OPTION_LIST.map((fontOpt) => {
                    const active = card.typography.nameFont === fontOpt.id;
                    return (
                      <button
                        key={fontOpt.id}
                        type="button"
                        onClick={() => updateTypography({ nameFont: fontOpt.id })}
                        className={`px-2.5 py-2.5 rounded-lg border text-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#c8a253]/16 border-[#c8a253] text-[#f5dda0]'
                            : 'bg-[#111215] border-white/8 text-[#d4cfc4] hover:border-white/25'
                        }`}
                      >
                        <div
                          className="text-lg leading-tight truncate"
                          style={{ fontFamily: fontOpt.cssFamily }}
                        >
                          {card.name.trim() || fontOpt.sample.slice(0, 2)}
                        </div>
                        <div className="text-[11px] text-[#8e8a80] mt-1 truncate">
                          {fontOpt.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Independent Font Selectors for Title / Plaque / Body */}
              <div className="grid grid-cols-1 gap-3">
                {(
                  [
                    {
                      key: 'titleFont' as const,
                      label: '武将称号字体',
                      sample: card.title.trim() || '少年将军',
                    },
                    {
                      key: 'plaqueFont' as const,
                      label: '技能名牌字体',
                      sample: card.skills[0]?.name || '龙胆',
                    },
                    {
                      key: 'bodyFont' as const,
                      label: '技能描述正文字体',
                      sample: '你可以将【杀】当【闪】使用',
                    },
                  ]
                ).map((zone) => {
                  const selectedId: CardFontId = card.typography[zone.key] ?? 'brush';
                  const selectedOpt =
                    FONT_OPTION_LIST.find((f) => f.id === selectedId) ?? FONT_OPTION_LIST[0];
                  return (
                    <div
                      key={zone.key}
                      className="flex items-center justify-between gap-3 py-2 border-b border-white/6 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-[#b8b3a8]">{zone.label}</div>
                        <div
                          className="text-xs text-[#d8b566] mt-0.5 truncate"
                          style={{ fontFamily: selectedOpt.cssFamily }}
                        >
                          {zone.sample}
                        </div>
                      </div>
                      <select
                        value={selectedId}
                        onChange={(e) =>
                          updateTypography({ [zone.key]: e.target.value as CardFontId })
                        }
                        className="w-36 shrink-0 px-2.5 py-1.5 text-xs rounded-lg bg-[#111215] border border-white/12 text-[#f3efe6] focus:outline-none focus:border-[#c8a253]/70"
                      >
                        {FONT_OPTION_LIST.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/8" />

            {/* Frame Style */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#ece7dc]">卡框版本风格</h2>
              <div className="grid grid-cols-1 gap-2">
                {CARD_FRAME_STYLES.map((style) => {
                  const active = card.cardStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => updateField('cardStyle', style.id)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#c8a253]/14 border-[#c8a253] text-[#f5dda0]'
                          : 'bg-[#111215] border-white/8 text-[#d4cfc4] hover:border-white/25'
                      }`}
                    >
                      <span className="text-xs font-semibold">{style.label}</span>
                      <span className="text-[11px] text-[#8e8a80]">{style.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/8" />

            {/* Skill Box Layout Sliders */}
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#ece7dc]">技能框精细排版</h2>

              <div className="flex items-center justify-between py-1">
                <div>
                  <div className="text-xs font-medium text-[#e6e1d6]">技能字号自动防溢出</div>
                  <div className="text-[11px] text-[#807c74]">
                    技能较长时自动缩小字号以完整显示
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateTypography({ autoFitText: !card.typography.autoFitText })
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    card.typography.autoFitText
                      ? 'bg-[#c8a253]/20 border-[#c8a253] text-[#f5dda0]'
                      : 'bg-[#111215] border-white/10 text-[#9d9990]'
                  }`}
                >
                  {card.typography.autoFitText ? '已开启' : '已关闭'}
                </button>
              </div>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8b3a8]">技能基础字号</span>
                  <span className="font-mono-tabular text-[#d8b566]">
                    {card.typography.skillFontSize} px
                  </span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={28}
                  step={0.5}
                  value={card.typography.skillFontSize}
                  onChange={(e) =>
                    updateTypography({ skillFontSize: Number(e.target.value) })
                  }
                  className="studio-range w-full"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8b3a8]">半透明技能框高度</span>
                  <span className="font-mono-tabular text-[#d8b566]">
                    {card.typography.skillPanelHeight}%
                  </span>
                </div>
                <input
                  type="range"
                  min={22}
                  max={45}
                  step={1}
                  value={card.typography.skillPanelHeight}
                  onChange={(e) =>
                    updateTypography({ skillPanelHeight: Number(e.target.value) })
                  }
                  className="studio-range w-full"
                />
              </label>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#e6e1d6]">技能名与描述对齐方式</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateTypography({
                        skillHorizontalAlign: 'indent',
                        skillVerticalAlign: 'top',
                        skillPlaqueGap: 10,
                        skillPlaqueOffsetY: 0,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-[#c8a253] hover:text-[#f2d68a] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>复位对齐</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'indent', label: '经典缩进' },
                      { id: 'flush', label: '全行齐平' },
                      { id: 'stacked', label: '独立换行' },
                    ] as Array<{ id: SkillHorizontalAlign; label: string }>
                  ).map((opt) => {
                    const active = (card.typography.skillHorizontalAlign ?? 'indent') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateTypography({ skillHorizontalAlign: opt.id })}
                        className={`py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#c8a253]/20 border-[#c8a253] text-[#f5dda0] font-semibold'
                            : 'bg-[#111215] border-white/10 text-[#a39f96] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {(card.typography.skillHorizontalAlign ?? 'indent') !== 'stacked' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'top', label: '名牌顶部对齐' },
                        { id: 'middle', label: '名牌垂直居中' },
                      ] as Array<{ id: SkillVerticalAlign; label: string }>
                    ).map((opt) => {
                      const active = (card.typography.skillVerticalAlign ?? 'top') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateTypography({ skillVerticalAlign: opt.id })}
                          className={`py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#c8a253]/20 border-[#c8a253] text-[#f5dda0] font-semibold'
                              : 'bg-[#111215] border-white/10 text-[#a39f96] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8b3a8]">技能名牌与描述间距</span>
                  <span className="font-mono-tabular text-[#d8b566]">
                    {card.typography.skillPlaqueGap ?? 10} px
                  </span>
                </div>
                <input
                  type="range"
                  min={-6}
                  max={44}
                  step={1}
                  value={card.typography.skillPlaqueGap ?? 10}
                  onChange={(e) =>
                    updateTypography({ skillPlaqueGap: Number(e.target.value) })
                  }
                  className="studio-range w-full"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8b3a8]">技能名牌纵向微调</span>
                  <span className="font-mono-tabular text-[#d8b566]">
                    {(card.typography.skillPlaqueOffsetY ?? 0) > 0
                      ? `+${card.typography.skillPlaqueOffsetY}`
                      : card.typography.skillPlaqueOffsetY ?? 0}{' '}
                    px
                  </span>
                </div>
                <input
                  type="range"
                  min={-14}
                  max={14}
                  step={1}
                  value={card.typography.skillPlaqueOffsetY ?? 0}
                  onChange={(e) =>
                    updateTypography({ skillPlaqueOffsetY: Number(e.target.value) })
                  }
                  className="studio-range w-full"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8b3a8]">技能框背景不透明度</span>
                  <span className="font-mono-tabular text-[#d8b566]">
                    {Math.round(card.typography.skillPanelOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.55}
                  max={0.96}
                  step={0.01}
                  value={card.typography.skillPanelOpacity}
                  onChange={(e) =>
                    updateTypography({ skillPanelOpacity: Number(e.target.value) })
                  }
                  className="studio-range w-full"
                />
              </label>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
