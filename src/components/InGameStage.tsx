import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  RotateCcw,
} from 'lucide-react';
import { IDENTITY_META } from '../data/presets';
import type { GeneralCardData, ImageTransform, InGameIdentity } from '../types/card';
import { exportInGamePortraitAsPng } from '../utils/exportCard';
import {
  INGAME_PORTRAIT_HEIGHT,
  INGAME_PORTRAIT_WIDTH,
  renderInGamePortraitToCanvas,
} from '../utils/inGameCanvasRenderer';

interface InGameStageProps {
  card: GeneralCardData;
  loadedImage: HTMLImageElement | null;
  fontsLoaded: boolean;
  exportScale: 1 | 2 | 3;
  onExportScaleChange: (scale: 1 | 2 | 3) => void;
  onUpdateTransform: (partial: Partial<ImageTransform>) => void;
  onResetTransform: () => void;
  onChangeIdentity: (identity: InGameIdentity) => void;
  onSaveToDeck: () => void;
  justSaved: boolean;
}

const IDENTITY_OPTIONS: InGameIdentity[] = [
  'none',
  'lord',
  'loyalist',
  'rebel',
  'renegade',
];

export function InGameStage({
  card,
  loadedImage,
  fontsLoaded,
  exportScale,
  onExportScaleChange,
  onUpdateTransform,
  onResetTransform,
  onChangeIdentity,
  onSaveToDeck,
  justSaved,
}: InGameStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  // Render live canvas whenever card, image, or fonts update
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderInGamePortraitToCanvas(canvas, card, loadedImage);
  }, [card, loadedImage, fontsLoaded]);

  // Also ensure fonts trigger a crisp redraw after selection changes
  useEffect(() => {
    if (!document.fonts || !document.fonts.load) return;
    let cancelled = false;
    Promise.all([
      document.fonts.load('400 32px "Ma Shan Zheng"'),
      document.fonts.load('400 32px "Zhi Mang Xing"'),
      document.fonts.load('400 32px "Long Cang"'),
      document.fonts.load('400 32px "ZCOOL XiaoWei"'),
      document.fonts.load('400 32px "ZCOOL QingKe HuangYou"'),
      document.fonts.load('700 32px "Noto Serif SC"'),
    ])
      .then(() => {
        if (!cancelled && canvasRef.current) {
          renderInGamePortraitToCanvas(canvasRef.current, card, loadedImage);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [card, loadedImage]);

  const activeTransform = card.inGameImageTransform ?? card.imageTransform;

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        originX: activeTransform.x,
        originY: activeTransform.y,
      };
      setIsDragging(true);
    },
    [activeTransform.x, activeTransform.y]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current.active || !frameRef.current) return;
      const rect = frameRef.current.getBoundingClientRect();
      const ratio = INGAME_PORTRAIT_WIDTH / rect.width;
      const dx = (e.clientX - dragRef.current.startX) * ratio;
      const dy = (e.clientY - dragRef.current.startY) * ratio;

      const nextX = Math.max(-320, Math.min(320, Math.round(dragRef.current.originX + dx)));
      const nextY = Math.max(-320, Math.min(320, Math.round(dragRef.current.originY + dy)));
      onUpdateTransform({ x: nextX, y: nextY });
    },
    [onUpdateTransform]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.active) {
      dragRef.current.active = false;
      setIsDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.04 : -0.04;
      const nextScale = Math.max(
        0.5,
        Math.min(2.5, Number((activeTransform.scale + delta).toFixed(2)))
      );
      onUpdateTransform({ scale: nextScale });
    },
    [activeTransform.scale, onUpdateTransform]
  );

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await exportInGamePortraitAsPng(card, exportScale);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full flex flex-col items-center justify-between flex-1">
      {/* Centered Authentic SanGuoSha In-Game General Display Frame */}
      <div className="flex-1 flex items-center justify-center w-full my-auto py-1">
        <div
          ref={frameRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          className={`relative w-full max-w-[356px] xl:max-w-[388px] aspect-[540/740] select-none touch-none rounded-[18px] shadow-[0_28px_70px_rgba(0,0,0,0.72),0_4px_16px_rgba(0,0,0,0.5)] ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={INGAME_PORTRAIT_WIDTH}
            height={INGAME_PORTRAIT_HEIGHT}
            className="block w-full h-full"
            aria-label={`${card.name || '自定义武将'} 局内武将展示实时预览`}
          />
        </div>
      </div>

      {/* Compact Controls Strip Matching Physical Card Stage */}
      <div className="w-full max-w-[520px] mt-4 flex flex-col items-center gap-3">
        {/* Identity Stamp Switcher + Quick Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#181a1f] border border-white/8">
            {IDENTITY_OPTIONS.map((idKey) => {
              const meta = IDENTITY_META[idKey];
              const active = (card.inGameIdentity ?? 'none') === idKey;
              return (
                <button
                  key={idKey}
                  type="button"
                  onClick={() => onChangeIdentity(idKey)}
                  className={`px-2.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#c8a253] text-[#14120e] font-semibold'
                      : 'text-[#a39f96] hover:text-white'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onResetTransform}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#1b1d22] border border-white/10 text-[#d4cfc4] hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重置构图</span>
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#1b1d22] border border-[#c8a253]/45 text-[#f5dda0] hover:bg-[#c8a253]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? '渲染中...' : '导出局内图'}</span>
          </button>

          <button
            type="button"
            onClick={onSaveToDeck}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              justSaved
                ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                : 'bg-[#1b1d22] border-white/10 text-[#d4cfc4] hover:border-[#c8a253]/50 hover:text-[#f5dda0]'
            }`}
          >
            {justSaved ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <BookmarkPlus className="w-3.5 h-3.5" />
            )}
            <span>{justSaved ? '已存入武将库' : '保存武将'}</span>
          </button>
        </div>

        {/* Export Scale & Drag Hint */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#8c8880]">
          <span>局内图导出</span>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#181a1f] border border-white/8">
            {(
              [
                { value: 1, label: '1x 标准' },
                { value: 2, label: '2x 高清' },
                { value: 3, label: '3x 超清' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onExportScaleChange(opt.value)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  exportScale === opt.value
                    ? 'bg-[#c8a253] text-[#14120e] font-semibold'
                    : 'text-[#a39f96] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline">
            直接拖拽画面移动立绘，滚轮缩放
          </span>
        </div>
      </div>
    </div>
  );
}
