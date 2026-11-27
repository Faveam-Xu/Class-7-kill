import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CreditCard,
  Monitor,
  Move,
  RotateCcw,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import type { GeneralCardData, ImageTransform, InGameIdentity } from '../types/card';
import {
  CARD_BASE_HEIGHT,
  CARD_BASE_WIDTH,
  renderCardBackToCanvas,
  renderGeneralCardToCanvas,
} from '../utils/cardCanvasRenderer';
import { loadCardImage } from '../utils/exportCard';
import { InGameStage } from './InGameStage';

export type StageMode = 'card' | 'ingame';

interface CardStageProps {
  card: GeneralCardData;
  stageMode: StageMode;
  onStageModeChange: (mode: StageMode) => void;
  exportScale: 1 | 2 | 3;
  onExportScaleChange: (scale: 1 | 2 | 3) => void;
  onUpdateTransform: (partial: Partial<ImageTransform>) => void;
  onUpdateInGameTransform: (partial: Partial<ImageTransform>) => void;
  onChangeIdentity: (identity: InGameIdentity) => void;
  onResetTransform: () => void;
  onResetInGameTransform: () => void;
  onSaveToDeck: () => void;
  justSaved: boolean;
}

export function CardStage({
  card,
  stageMode,
  onStageModeChange,
  exportScale,
  onExportScaleChange,
  onUpdateTransform,
  onUpdateInGameTransform,
  onChangeIdentity,
  onResetTransform,
  onResetInGameTransform,
  onSaveToDeck,
  justSaved,
}: CardStageProps) {
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageCardRef = useRef<HTMLDivElement | null>(null);

  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [inspect3D, setInspect3D] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Wait for all Chinese Google Fonts to finish loading and redraw canvas
  useEffect(() => {
    let mounted = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (mounted) setFontsLoaded(true);
      });
    } else {
      setFontsLoaded(true);
    }
    return () => {
      mounted = false;
    };
  }, []);

  // Ensure selected fonts are loaded before rendering canvas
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
        if (!cancelled && frontCanvasRef.current && stageMode === 'card') {
          renderGeneralCardToCanvas(frontCanvasRef.current, card, loadedImage);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    card.typography.nameFont,
    card.typography.titleFont,
    card.typography.plaqueFont,
    card.typography.bodyFont,
    stageMode,
    card,
    loadedImage,
  ]);

  // Load general artwork image
  useEffect(() => {
    let active = true;
    if (!card.imageUrl) {
      setLoadedImage(null);
      return;
    }
    loadCardImage(card.imageUrl).then((img) => {
      if (active) setLoadedImage(img);
    });
    return () => {
      active = false;
    };
  }, [card.imageUrl]);

  // Re-render card front whenever card data, image, fonts, or mode changes
  useEffect(() => {
    if (stageMode !== 'card') return;
    const canvas = frontCanvasRef.current;
    if (!canvas) return;
    renderGeneralCardToCanvas(canvas, card, loadedImage);
  }, [card, loadedImage, fontsLoaded, stageMode]);

  // Render card back
  useEffect(() => {
    if (stageMode !== 'card') return;
    const canvas = backCanvasRef.current;
    if (!canvas) return;
    renderCardBackToCanvas(canvas);
  }, [fontsLoaded, stageMode]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (inspect3D || isFlipped) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        originX: card.imageTransform.x,
        originY: card.imageTransform.y,
      };
      setIsDragging(true);
    },
    [inspect3D, isFlipped, card.imageTransform.x, card.imageTransform.y]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (inspect3D && stageCardRef.current) {
        const rect = stageCardRef.current.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const ry = (px - 0.5) * 18;
        const rx = (0.5 - py) * 16;
        setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
        return;
      }

      if (!dragRef.current.active || !stageCardRef.current) return;
      const rect = stageCardRef.current.getBoundingClientRect();
      const ratio = CARD_BASE_WIDTH / rect.width;
      const dx = (e.clientX - dragRef.current.startX) * ratio;
      const dy = (e.clientY - dragRef.current.startY) * ratio;

      const nextX = Math.max(-320, Math.min(320, Math.round(dragRef.current.originX + dx)));
      const nextY = Math.max(-320, Math.min(320, Math.round(dragRef.current.originY + dy)));
      onUpdateTransform({ x: nextX, y: nextY });
    },
    [inspect3D, onUpdateTransform]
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

  const handlePointerLeave = useCallback(() => {
    if (inspect3D) {
      setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
    }
  }, [inspect3D]);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (inspect3D || isFlipped) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.04 : -0.04;
      const nextScale = Math.max(
        0.5,
        Math.min(2.5, Number((card.imageTransform.scale + delta).toFixed(2)))
      );
      onUpdateTransform({ scale: nextScale });
    },
    [inspect3D, isFlipped, card.imageTransform.scale, onUpdateTransform]
  );

  const combinedTransform = inspect3D
    ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${(tilt.ry + (isFlipped ? 180 : 0)).toFixed(2)}deg)`
    : `rotateY(${isFlipped ? 180 : 0}deg)`;

  return (
    <section
      aria-label="武将双界面实时预览台"
      className="relative flex flex-col items-center justify-between min-h-[620px] lg:min-h-[calc(100vh-65px)] px-4 py-5 lg:px-8 lg:py-6 bg-[radial-gradient(ellipse_at_50%_38%,rgba(200,162,83,0.09)_0%,rgba(17,18,21,0)_68%)]"
    >
      {/* Dual Display Mode Switcher + Quiet Info Line */}
      <div className="w-full max-w-[920px] flex flex-wrap items-center justify-between gap-3 mb-4">
        <div
          role="tablist"
          aria-label="展示界面切换"
          className="inline-flex items-center p-1 rounded-lg bg-[#181a1f] border border-white/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={stageMode === 'card'}
            onClick={() => onStageModeChange('card')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stageMode === 'card'
                ? 'bg-[#c8a253] text-[#14120e] font-semibold'
                : 'text-[#a39f96] hover:text-white'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>实卡武将牌</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={stageMode === 'ingame'}
            onClick={() => onStageModeChange('ingame')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stageMode === 'ingame'
                ? 'bg-[#c8a253] text-[#14120e] font-semibold'
                : 'text-[#a39f96] hover:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>局内武将展示</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#9d9990]">
          <span className="text-[#d8b566] font-medium">
            {card.prefixBadge ? `${card.prefixBadge}·` : ''}
            {card.name || '未命名武将'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-[#807c74]">
            {stageMode === 'card'
              ? exportScale === 1
                ? '420×596 px'
                : exportScale === 2
                ? '840×1192 px'
                : '1260×1788 px'
              : exportScale === 1
              ? '270×370 px'
              : exportScale === 2
              ? '540×740 px'
              : '810×1110 px'}
          </span>
        </div>
      </div>

      {/* MODE 1: AUTHENTIC PHYSICAL CARD STAGE */}
      {stageMode === 'card' ? (
        <>
          <div className="flex-1 flex items-center justify-center w-full my-auto py-1">
            <div
              ref={stageCardRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerLeave}
              onWheel={handleWheel}
              className={`card-stage-perspective relative w-full max-w-[386px] xl:max-w-[416px] aspect-[840/1192] select-none touch-none ${
                inspect3D || isFlipped
                  ? 'cursor-default'
                  : isDragging
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
              }`}
            >
              <div
                className="card-3d-inner relative w-full h-full"
                style={{
                  transform: combinedTransform,
                  transition: inspect3D
                    ? 'transform 0.14s cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'transform 0.55s cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <div className="card-face-front absolute inset-0 rounded-[14px] shadow-[0_28px_70px_rgba(0,0,0,0.72),0_4px_16px_rgba(0,0,0,0.5)] overflow-hidden">
                  <canvas
                    ref={frontCanvasRef}
                    width={CARD_BASE_WIDTH}
                    height={CARD_BASE_HEIGHT}
                    className="block w-full h-full"
                    aria-label={`${card.name || '自定义武将'} 武将牌正面实时预览`}
                  />
                  {inspect3D && (
                    <div
                      className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                      style={{
                        background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,244,205,0.22) 0%, rgba(216,181,102,0.06) 35%, rgba(0,0,0,0) 68%)`,
                        mixBlendMode: 'screen',
                      }}
                    />
                  )}
                </div>

                <div className="card-face-back absolute inset-0 rounded-[14px] shadow-[0_28px_70px_rgba(0,0,0,0.72),0_4px_16px_rgba(0,0,0,0.5)] overflow-hidden">
                  <canvas
                    ref={backCanvasRef}
                    width={CARD_BASE_WIDTH}
                    height={CARD_BASE_HEIGHT}
                    className="block w-full h-full"
                    aria-label="七班杀武将牌经典卡背预览"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="w-full max-w-[490px] mt-4 flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setInspect3D((v) => !v);
                  setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inspect3D
                    ? 'bg-[#c8a253]/18 border-[#c8a253]/60 text-[#f5dda0]'
                    : 'bg-[#1b1d22] border-white/10 text-[#d4cfc4] hover:border-white/25 hover:text-white'
                }`}
              >
                {inspect3D ? <Sparkles className="w-3.5 h-3.5" /> : <Move className="w-3.5 h-3.5" />}
                <span>{inspect3D ? '3D 光泽检视中' : '拖拽调整立绘'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFlipped((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isFlipped
                    ? 'bg-[#c8a253]/18 border-[#c8a253]/60 text-[#f5dda0]'
                    : 'bg-[#1b1d22] border-white/10 text-[#d4cfc4] hover:border-white/25 hover:text-white'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{isFlipped ? '查看正面' : '翻转卡背'}</span>
              </button>

              <button
                type="button"
                onClick={onResetTransform}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1b1d22] border border-white/10 text-[#d4cfc4] hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置构图</span>
              </button>

              <button
                type="button"
                onClick={onSaveToDeck}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#8c8880]">
              <span>实卡导出</span>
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
                {inspect3D ? '移动鼠标观赏 3D 光泽' : '直接拖拽卡面移动立绘，滚轮缩放'}
              </span>
            </div>
          </div>
        </>
      ) : (
        /* MODE 2: AUTHENTIC IN-GAME GENERAL DISPLAY FRAME */
        <InGameStage
          card={card}
          loadedImage={loadedImage}
          fontsLoaded={fontsLoaded}
          exportScale={exportScale}
          onExportScaleChange={onExportScaleChange}
          onUpdateTransform={onUpdateInGameTransform}
          onResetTransform={onResetInGameTransform}
          onChangeIdentity={onChangeIdentity}
          onSaveToDeck={onSaveToDeck}
          justSaved={justSaved}
        />
      )}
    </section>
  );
}
