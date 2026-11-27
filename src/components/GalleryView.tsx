import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileJson,
  FolderOpen,
  Github,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { FACTION_THEMES } from '../data/presets';
import type { GeneralCardData } from '../types/card';
import { exportCardAsPng } from '../utils/exportCard';
import { CardThumbnail } from './CardThumbnail';

interface GalleryViewProps {
  mode: 'templates' | 'deck';
  cards: GeneralCardData[];
  onSelectCard: (card: GeneralCardData) => void;
  onCreateBlank: () => void;
  onDuplicateCard?: (card: GeneralCardData) => void;
  onDeleteCard?: (id: string) => void;
  onImportJson?: (imported: GeneralCardData[]) => void;
  onOpenGitHubSync?: () => void;
  githubUserLogin?: string | null;
}

export function GalleryView({
  mode,
  cards,
  onSelectCard,
  onCreateBlank,
  onDuplicateCard,
  onDeleteCard,
  onImportJson,
  onOpenGitHubSync,
  githubUserLogin,
}: GalleryViewProps) {
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const handleQuickExport = async (
    e: React.MouseEvent,
    card: GeneralCardData
  ) => {
    e.stopPropagation();
    setExportingId(card.id);
    try {
      await exportCardAsPng(card, 2);
    } finally {
      setExportingId(null);
    }
  };

  const handleExportDeckJson = () => {
    const blob = new Blob([JSON.stringify(cards, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `三国杀DIY武将库_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file || !onImportJson) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list: GeneralCardData[] = Array.isArray(parsed) ? parsed : [parsed];
        const valid = list.filter(
          (item) => item && typeof item.name === 'string' && Array.isArray(item.skills)
        );
        if (valid.length === 0) {
          setImportFeedback('未识别到有效的武将牌配置数据。');
          return;
        }
        onImportJson(valid);
        setImportFeedback(`已成功导入 ${valid.length} 张武将牌配方。`);
      } catch {
        setImportFeedback('JSON 文件解析失败，请确认文件格式正确。');
      }
    };
    reader.readAsText(file);
  };

  return (
    <main className="max-w-[1280px] mx-auto px-6 py-10">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-white/8">
        <div className="space-y-1.5">
          <h1 className="font-serif-sc text-2xl sm:text-3xl font-bold tracking-tight text-[#f3efe6] [text-wrap:balance]">
            {mode === 'templates' ? '经典三国杀武将模板' : '我的自定义武将库'}
          </h1>
          <p className="text-sm text-[#9d9990]">
            {mode === 'templates'
              ? '点击任意经典武将模板即可载入工坊，直接替换立绘、改写技能或调整势力与体力。'
              : '保存在本地浏览器中的 DIY 武将牌，可随时继续编辑、导出高清图片或备份为 JSON 配方。'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {mode === 'deck' && (
            <>
              {onOpenGitHubSync && (
                <button
                  type="button"
                  onClick={onOpenGitHubSync}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1b1d22] border border-[#c8a253]/45 text-[#f5dda0] hover:bg-[#c8a253]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Github className="w-3.5 h-3.5" />
                  <span>
                    {githubUserLogin ? `GitHub 同步 (@${githubUserLogin})` : '同步到 GitHub'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1b1d22] border border-white/10 text-[#d4cfc4] hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>导入配方</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  handleImportFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              {cards.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportDeckJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1b1d22] border border-white/10 text-[#d4cfc4] hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>导出备份</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onCreateBlank}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#c8a253] text-[#14120e] hover:bg-[#d8b566] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新建空白武将</span>
          </button>
        </div>
      </div>

      {importFeedback && (
        <div className="mt-4 text-xs text-[#d8b566]">{importFeedback}</div>
      )}

      {/* Empty State for Saved Deck */}
      {cards.length === 0 ? (
        <div className="my-20 flex flex-col items-center justify-center text-center space-y-4">
          <FolderOpen className="w-10 h-10 text-[#6e6a61]" />
          <div className="space-y-1">
            <h2 className="text-base font-medium text-[#ece7dc]">
              武将库中还没有保存的作品
            </h2>
            <p className="text-xs text-[#8a867e] max-w-sm">
              在设计工坊中点击「保存武将」即可将您 DIY 的专属三国杀卡牌收入此处。
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateBlank}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#c8a253] text-[#14120e] hover:bg-[#d8b566] transition-colors cursor-pointer"
          >
            前往工坊创作
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {cards.map((card) => {
            const theme = FACTION_THEMES[card.faction];
            return (
              <article
                key={card.id}
                className="group flex flex-col"
              >
                {/* Live Canvas Card Preview */}
                <button
                  type="button"
                  onClick={() => onSelectCard(card)}
                  className="block w-full text-left rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a253] transition-transform duration-200 group-hover:-translate-y-1 cursor-pointer"
                >
                  <CardThumbnail card={card} />
                </button>

                {/* Clean Unboxed Card Metadata (Zero-Pill Discipline) */}
                <div className="mt-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#f3efe6] truncate">
                      {card.prefixBadge ? `${card.prefixBadge}·` : ''}
                      {card.name || '未命名武将'}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[#9d9990] truncate">
                      <span>{theme.fullName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{card.maxHp} 体力</span>
                      <span aria-hidden="true">·</span>
                      <span>{card.skills.length} 技能</span>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleQuickExport(e, card)}
                      disabled={exportingId === card.id}
                      title="导出高清 PNG"
                      aria-label={`导出 ${card.name} 高清 PNG`}
                      className="p-2 rounded-md text-[#a39f96] hover:text-[#f5dda0] hover:bg-white/6 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    {mode === 'deck' && onDuplicateCard && (
                      <button
                        type="button"
                        onClick={() => onDuplicateCard(card)}
                        title="复制一份"
                        aria-label={`复制 ${card.name}`}
                        className="p-2 rounded-md text-[#a39f96] hover:text-white hover:bg-white/6 transition-colors cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    )}

                    {mode === 'deck' && onDeleteCard && (
                      <button
                        type="button"
                        onClick={() => onDeleteCard(card.id)}
                        title="删除武将"
                        aria-label={`删除 ${card.name}`}
                        className="p-2 rounded-md text-[#a39f96] hover:text-red-400 hover:bg-red-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
