import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileText,
  Github,
  Image as ImageIcon,
  Monitor,
  X,
} from 'lucide-react';
import type { GeneralCardData } from '../types/card';
import {
  exportCardAsPng,
  exportGeneralJson,
  exportGeneralMarkdown,
  exportGeneralTxt,
  exportInGamePortraitAsPng,
  formatGeneralTextProfile,
} from '../utils/exportCard';

interface ExportModalProps {
  card: GeneralCardData;
  exportScale: 1 | 2 | 3;
  onExportScaleChange: (scale: 1 | 2 | 3) => void;
  onOpenGitHubSync?: () => void;
  onClose: () => void;
}

export function ExportModal({
  card,
  exportScale,
  onExportScaleChange,
  onOpenGitHubSync,
  onClose,
}: ExportModalProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const profileText = useMemo(() => formatGeneralTextProfile(card), [card]);

  const handleExportCard = async () => {
    setBusyAction('card');
    try {
      await exportCardAsPng(card, exportScale);
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportHud = async () => {
    setBusyAction('hud');
    try {
      await exportInGamePortraitAsPng(card, exportScale);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(profileText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback textarea copy if clipboard API is restricted
      const ta = document.createElement('textarea');
      ta.value = profileText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="导出卡牌与武将档案"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[680px] max-h-[90vh] flex flex-col rounded-2xl bg-[#16181c] border border-white/12 shadow-[0_28px_72px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div>
            <h2 className="font-serif-sc text-lg font-bold text-[#f3efe6]">
              导出中心 · {card.prefixBadge ? `${card.prefixBadge}·` : ''}
              {card.name || '未命名武将'}
            </h2>
            <p className="text-xs text-[#9d9990] mt-0.5">
              支持导出实卡高清图、局内武将展示图，以及完整的技能描述与人物介绍文档
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导出窗口"
            className="p-2 rounded-lg text-[#9d9990] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Section 1: Image Exports */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#d8b566]">一、高清图片导出</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Physical Card Export */}
              <div className="p-4 rounded-xl bg-[#111215] border border-white/8 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#f3efe6]">
                    <ImageIcon className="w-4 h-4 text-[#d8b566]" />
                    <span>实卡武将牌 PNG</span>
                  </div>
                  <p className="text-xs text-[#8c8880]">
                    62×88 mm 真实卡牌比例，按所选清晰度无损渲染导出。
                  </p>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#181a1f] border border-white/8">
                    {(
                      [
                        { value: 1, label: '1x 标准' },
                        { value: 2, label: '2x 高清' },
                        { value: 3, label: '3x 印刷级' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onExportScaleChange(opt.value)}
                        className={`px-2 py-1 text-[11px] rounded-md transition-colors cursor-pointer ${
                          exportScale === opt.value
                            ? 'bg-[#c8a253] text-[#14120e] font-semibold'
                            : 'text-[#a39f96] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExportCard}
                  disabled={busyAction !== null}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#c8a253] text-[#14120e] hover:bg-[#dbb96b] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {busyAction === 'card' ? '正在渲染实卡...' : '下载实卡 PNG'}
                  </span>
                </button>
              </div>

              {/* In-Game General Display Export */}
              <div className="p-4 rounded-xl bg-[#111215] border border-white/8 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#f3efe6]">
                    <Monitor className="w-4 h-4 text-[#d8b566]" />
                    <span>局内武将展示 PNG</span>
                  </div>
                  <p className="text-xs text-[#8c8880]">
                    还原三国杀局内武将框展示状态（势力圆徽、竖排名称、动态血条勾玉与称号），跟随左侧清晰度导出。
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExportHud}
                  disabled={busyAction !== null}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#23262e] border border-[#c8a253]/50 text-[#f5dda0] hover:bg-[#c8a253]/18 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {busyAction === 'hud' ? '正在渲染局内图...' : '下载局内武将 PNG'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Section 2: Skill Descriptions & Character Bio Export */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#d8b566]">
                二、技能描述与人物介绍导出
              </h3>
              <button
                type="button"
                onClick={handleCopyText}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                  copied
                    ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                    : 'bg-[#111215] border-white/10 text-[#d4cfc4] hover:border-white/25 hover:text-white'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? '已复制到剪贴板' : '一键复制全文'}</span>
              </button>
            </div>

            {/* Live Formatted Dossier Preview */}
            <pre className="w-full max-h-48 overflow-y-auto p-3.5 rounded-xl bg-[#0e0f12] border border-white/8 text-xs leading-relaxed text-[#cfc9bc] whitespace-pre-wrap font-mono-tabular">
              {profileText}
            </pre>

            {/* Export Format Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => exportGeneralTxt(card)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg bg-[#111215] border border-white/12 text-[#ece7dc] hover:border-[#c8a253]/60 hover:text-[#f5dda0] transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#d8b566]" />
                <span>导出纯文本 (.txt)</span>
              </button>

              <button
                type="button"
                onClick={() => exportGeneralMarkdown(card)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg bg-[#111215] border border-white/12 text-[#ece7dc] hover:border-[#c8a253]/60 hover:text-[#f5dda0] transition-colors cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5 text-[#d8b566]" />
                <span>导出 Markdown (.md)</span>
              </button>

              <button
                type="button"
                onClick={() => exportGeneralJson(card)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg bg-[#111215] border border-white/12 text-[#ece7dc] hover:border-[#c8a253]/60 hover:text-[#f5dda0] transition-colors cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-[#d8b566]" />
                <span>导出配置配方 (.json)</span>
              </button>
            </div>
          </div>

          {/* Section 3: GitHub Cloud Sync Shortcut */}
          {onOpenGitHubSync && (
            <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold text-[#d8b566]">三、云端武将库同步</h3>
                <p className="text-[11px] text-[#8c8880] mt-0.5">
                  授权 GitHub 账号，将整个武将库直接保存至你的 GitHub 仓库或从云端拉取恢复
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenGitHubSync}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1b1d22] border border-[#c8a253]/50 text-[#f5dda0] hover:bg-[#c8a253]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Github className="w-3.5 h-3.5" />
                <span>同步武将库到 GitHub</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
