import { useEffect, useRef } from 'react';
import type { GeneralCardData } from '../types/card';
import {
  CARD_BASE_HEIGHT,
  CARD_BASE_WIDTH,
  renderGeneralCardToCanvas,
} from '../utils/cardCanvasRenderer';
import { loadCardImage } from '../utils/exportCard';

interface CardThumbnailProps {
  card: GeneralCardData;
  className?: string;
}

export function CardThumbnail({ card, className = '' }: CardThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;

    async function draw() {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const img = await loadCardImage(card.imageUrl);
      if (!active || !canvasRef.current) return;
      renderGeneralCardToCanvas(canvasRef.current, card, img);
    }

    draw();
    return () => {
      active = false;
    };
  }, [card]);

  return (
    <canvas
      ref={canvasRef}
      width={Math.round(CARD_BASE_WIDTH * 0.5)}
      height={Math.round(CARD_BASE_HEIGHT * 0.5)}
      className={`block w-full h-auto rounded-[12px] shadow-[0_12px_28px_rgba(0,0,0,0.48)] ${className}`}
      aria-label={`${card.name} 武将牌缩略图`}
    />
  );
}
