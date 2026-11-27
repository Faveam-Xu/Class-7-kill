import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { CardStage, type StageMode } from './components/CardStage';
import { EditorPanel } from './components/EditorPanel';
import { ExportModal } from './components/ExportModal';
import { GalleryView } from './components/GalleryView';
import { GitHubSyncModal, type GitHubAuthState } from './components/GitHubSyncModal';
import {
  DEFAULT_IMAGE_TRANSFORM,
  DEFAULT_INGAME_IMAGE_TRANSFORM,
  DEFAULT_TYPOGRAPHY,
  PRESET_CARDS,
} from './data/presets';
import type { GeneralCardData, ImageTransform, InGameIdentity } from './types/card';

type ActiveView = 'forge' | 'templates' | 'deck';

const STORAGE_KEY_DECK = 'sgs_diy_forge_deck_v1';
const STORAGE_KEY_DRAFT = 'sgs_diy_forge_draft_v4';

function normalizeCard(raw: Partial<GeneralCardData>): GeneralCardData {
  const fallback = PRESET_CARDS[0];
  const baseImageTransform: ImageTransform = {
    ...DEFAULT_IMAGE_TRANSFORM,
    ...(raw.imageTransform ?? {}),
  };
  const inGameImageTransform: ImageTransform = {
    ...DEFAULT_INGAME_IMAGE_TRANSFORM,
    ...(raw.inGameImageTransform ?? raw.imageTransform ?? {}),
  };
  return {
    ...fallback,
    ...raw,
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    inGameIdentity: raw.inGameIdentity ?? 'loyalist',
    skills: Array.isArray(raw.skills)
      ? raw.skills.map((s) => ({ ...s }))
      : fallback.skills.map((s) => ({ ...s })),
    imageTransform: baseImageTransform,
    inGameImageTransform,
    typography: {
      ...DEFAULT_TYPOGRAPHY,
      ...(raw.typography ?? {}),
    },
  };
}

function cloneCard(card: GeneralCardData): GeneralCardData {
  return normalizeCard(card);
}

function loadSavedDeck(): GeneralCardData[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DECK);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((item) => normalizeCard(item)) : [];
  } catch {
    return [];
  }
}

function loadDraftCard(): GeneralCardData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DRAFT);
    if (!raw) return cloneCard(PRESET_CARDS[0]);
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.name === 'string' && Array.isArray(parsed.skills)) {
      return normalizeCard(parsed);
    }
  } catch {
    // Fallback to flagship preset
  }
  return cloneCard(PRESET_CARDS[0]);
}

function createBlankCard(): GeneralCardData {
  return {
    id: `custom-${Date.now()}`,
    name: '无名将',
    title: '初出茅庐',
    faction: 'wu',
    dualFaction: '',
    cardStyle: 'classic',
    isLord: false,
    hp: 4,
    maxHp: 4,
    armor: 0,
    prefixBadge: '',
    skills: [
      {
        id: `sk-${Date.now()}`,
        name: '奋威',
        tag: 'none',
        description:
          '出牌阶段限一次，你可以弃置一张红桃♥手牌，然后摸两张牌并视为对攻击范围内的一名角色使用一张【杀】。',
      },
    ],
    quote: '“大丈夫生于乱世，当带三尺剑立不世之功。”',
    bio: '自定义原创三国武将，可在此填写人物生平事迹、性格特点与技能设计背景。',
    inGameIdentity: 'loyalist',
    illustrator: '',
    copyright: '',
    cardNumber: '',
    expansionSeal: '',
    imageUrl: PRESET_CARDS[0].imageUrl,
    imageTransform: { ...DEFAULT_IMAGE_TRANSFORM },
    inGameImageTransform: { ...DEFAULT_INGAME_IMAGE_TRANSFORM },
    typography: { ...DEFAULT_TYPOGRAPHY },
    updatedAt: Date.now(),
  };
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('forge');
  const [stageMode, setStageMode] = useState<StageMode>('card');
  const [card, setCard] = useState<GeneralCardData>(() => loadDraftCard());
  const [savedDeck, setSavedDeck] = useState<GeneralCardData[]>(() => loadSavedDeck());
  const [exportScale, setExportScale] = useState<1 | 2 | 3>(2);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showGitHubSyncModal, setShowGitHubSyncModal] = useState(false);
  // Session token lives strictly in memory (never written to localStorage/sessionStorage)
  const [githubAuth, setGithubAuth] = useState<GitHubAuthState | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DRAFT, JSON.stringify(card));
    } catch {
      // Ignore storage quota errors
    }
  }, [card]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DECK, JSON.stringify(savedDeck));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedDeck]);

  const handleUpdateTransform = useCallback((partial: Partial<ImageTransform>) => {
    setCard((prev) => ({
      ...prev,
      imageTransform: { ...prev.imageTransform, ...partial },
      updatedAt: Date.now(),
    }));
  }, []);

  const handleUpdateInGameTransform = useCallback((partial: Partial<ImageTransform>) => {
    setCard((prev) => ({
      ...prev,
      inGameImageTransform: {
        ...(prev.inGameImageTransform ?? prev.imageTransform),
        ...partial,
      },
      updatedAt: Date.now(),
    }));
  }, []);

  const handleChangeIdentity = useCallback((inGameIdentity: InGameIdentity) => {
    setCard((prev) => ({
      ...prev,
      inGameIdentity,
      updatedAt: Date.now(),
    }));
  }, []);

  const handleResetTransform = useCallback(() => {
    setCard((prev) => ({
      ...prev,
      imageTransform: { ...DEFAULT_IMAGE_TRANSFORM },
      updatedAt: Date.now(),
    }));
  }, []);

  const handleResetInGameTransform = useCallback(() => {
    setCard((prev) => ({
      ...prev,
      inGameImageTransform: { ...DEFAULT_INGAME_IMAGE_TRANSFORM },
      updatedAt: Date.now(),
    }));
  }, []);

  const handleSaveToDeck = () => {
    const isPresetId = card.id.startsWith('preset-');
    const savedCopy: GeneralCardData = {
      ...cloneCard(card),
      id: isPresetId ? `custom-${Date.now()}` : card.id,
      updatedAt: Date.now(),
    };

    if (isPresetId) {
      setCard(savedCopy);
    }

    setSavedDeck((prev) => {
      const idx = prev.findIndex((item) => item.id === savedCopy.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = savedCopy;
        return next;
      }
      return [savedCopy, ...prev];
    });

    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const handleSelectTemplate = (template: GeneralCardData) => {
    setCard(cloneCard(template));
    setActiveView('forge');
  };

  const handleSelectSavedCard = (saved: GeneralCardData) => {
    setCard(cloneCard(saved));
    setActiveView('forge');
  };

  const handleCreateBlank = () => {
    setCard(createBlankCard());
    setActiveView('forge');
  };

  const handleDuplicateCard = (source: GeneralCardData) => {
    const copy: GeneralCardData = {
      ...cloneCard(source),
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${source.name}·改`,
      updatedAt: Date.now(),
    };
    setSavedDeck((prev) => [copy, ...prev]);
  };

  const handleDeleteCard = (id: string) => {
    setSavedDeck((prev) => prev.filter((item) => item.id !== id));
  };

  const handleImportDeckJson = (imported: GeneralCardData[]) => {
    const normalized = imported.map((item, idx) => ({
      ...normalizeCard(item),
      id: `imported-${Date.now()}-${idx}`,
      updatedAt: Date.now(),
    }));
    setSavedDeck((prev) => [...normalized, ...prev]);
  };

  const handleSaveDraftAndGetDeck = (): GeneralCardData[] => {
    const isPresetId = card.id.startsWith('preset-');
    const savedCopy: GeneralCardData = {
      ...cloneCard(card),
      id: isPresetId ? `custom-${Date.now()}` : card.id,
      updatedAt: Date.now(),
    };
    if (isPresetId) {
      setCard(savedCopy);
    }
    const idx = savedDeck.findIndex((item) => item.id === savedCopy.id);
    const nextDeck =
      idx >= 0
        ? savedDeck.map((item, i) => (i === idx ? savedCopy : item))
        : [savedCopy, ...savedDeck];
    setSavedDeck(nextDeck);
    return nextDeck;
  };

  const handleMergeFromGitHub = (remoteCards: GeneralCardData[]): number => {
    const normalized = remoteCards.map((item) => normalizeCard(item));
    setSavedDeck((prev) => {
      const byId = new Map<string, GeneralCardData>();
      for (const local of prev) {
        byId.set(local.id, local);
      }
      for (const remote of normalized) {
        const existing = byId.get(remote.id);
        if (!existing || (remote.updatedAt ?? 0) >= (existing.updatedAt ?? 0)) {
          byId.set(remote.id, remote);
        }
      }
      return Array.from(byId.values()).sort(
        (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
      );
    });
    return normalized.length;
  };

  const handleReplaceFromGitHub = (remoteCards: GeneralCardData[]) => {
    const normalized = remoteCards.map((item) => normalizeCard(item));
    setSavedDeck(normalized);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#111215] text-[#f3efe6]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 px-5 lg:px-8 flex items-center justify-between gap-8 bg-[#111215]/95 backdrop-blur-md border-b border-white/8">
        <button
          type="button"
          onClick={() => setActiveView('forge')}
          className="font-serif-sc text-lg font-bold tracking-wide text-[#f3efe6] hover:text-[#f5dda0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          三国杀武将工坊
        </button>

        <nav aria-label="主导航" className="flex items-center gap-6 sm:gap-8 text-sm">
          {(
            [
              { id: 'forge', label: '设计工坊' },
              { id: 'templates', label: '经典模板' },
              {
                id: 'deck',
                label:
                  savedDeck.length > 0
                    ? `我的武将库 (${savedDeck.length})`
                    : '我的武将库',
              },
            ] as const
          ).map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`relative py-1 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-[#f5dda0]'
                    : 'text-[#9d9990] hover:text-[#f3efe6]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#c8a253]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#c8a253] text-[#14120e] hover:bg-[#dbb96b] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_12px_rgba(200,162,83,0.22)]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>导出中心</span>
          </button>
        </div>
      </header>

      {/* Main Content Views */}
      {activeView === 'forge' && (
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_430px] xl:grid-cols-[minmax(0,1fr)_470px]">
          <CardStage
            card={card}
            stageMode={stageMode}
            onStageModeChange={setStageMode}
            exportScale={exportScale}
            onExportScaleChange={setExportScale}
            onUpdateTransform={handleUpdateTransform}
            onUpdateInGameTransform={handleUpdateInGameTransform}
            onChangeIdentity={handleChangeIdentity}
            onResetTransform={handleResetTransform}
            onResetInGameTransform={handleResetInGameTransform}
            onSaveToDeck={handleSaveToDeck}
            justSaved={justSaved}
          />

          <EditorPanel
            card={card}
            stageMode={stageMode}
            onStageModeChange={setStageMode}
            onChangeCard={setCard}
            onResetTransform={
              stageMode === 'card' ? handleResetTransform : handleResetInGameTransform
            }
          />
        </main>
      )}

      {activeView === 'templates' && (
        <GalleryView
          mode="templates"
          cards={PRESET_CARDS}
          onSelectCard={handleSelectTemplate}
          onCreateBlank={handleCreateBlank}
        />
      )}

      {activeView === 'deck' && (
        <GalleryView
          mode="deck"
          cards={savedDeck}
          onSelectCard={handleSelectSavedCard}
          onCreateBlank={handleCreateBlank}
          onDuplicateCard={handleDuplicateCard}
          onDeleteCard={handleDeleteCard}
          onImportJson={handleImportDeckJson}
          onOpenGitHubSync={() => setShowGitHubSyncModal(true)}
          githubUserLogin={githubAuth?.user.login ?? null}
        />
      )}

      {/* Unified Export Modal: Card PNG, In-Game Portrait PNG, TXT/MD Skill & Bio Docs, JSON */}
      {showExportModal && (
        <ExportModal
          card={card}
          exportScale={exportScale}
          onExportScaleChange={setExportScale}
          onOpenGitHubSync={() => {
            setShowExportModal(false);
            setShowGitHubSyncModal(true);
          }}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* GitHub Cloud Sync Modal for General Deck */}
      {showGitHubSyncModal && (
        <GitHubSyncModal
          auth={githubAuth}
          onAuthChange={setGithubAuth}
          savedDeck={savedDeck}
          currentDraft={card}
          onSaveDraftAndGetDeck={handleSaveDraftAndGetDeck}
          onMergeDeck={handleMergeFromGitHub}
          onReplaceDeck={handleReplaceFromGitHub}
          onClose={() => setShowGitHubSyncModal(false)}
        />
      )}
    </div>
  );
}
