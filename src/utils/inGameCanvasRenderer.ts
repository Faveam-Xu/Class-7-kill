import { FACTION_THEMES, IDENTITY_META } from '../data/presets';
import type { GeneralCardData } from '../types/card';
import { resolveCanvasFont } from './cardCanvasRenderer';

export const INGAME_PORTRAIT_WIDTH = 540;
export const INGAME_PORTRAIT_HEIGHT = 740;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

interface HealthPalette {
  light: string;
  mid: string;
  dark: string;
  text: string;
  glow: string;
}

/**
 * Authentic SanGuoSha in-game health color state:
 * Healthy (>50% & >1 HP) = Emerald Green
 * Wounded (<=50% & >1 HP) = Warm Amber-Yellow
 * Critical (<=1 HP) = Crimson Red
 * Zero HP (Dying) = Ash Grey
 */
function getInGameHealthPalette(hp: number, maxHp: number): HealthPalette {
  if (hp <= 0) {
    return {
      light: '#7a756c',
      mid: '#4a4640',
      dark: '#1f1d1a',
      text: '#9c968b',
      glow: 'rgba(120, 114, 104, 0.25)',
    };
  }
  const ratio = hp / Math.max(1, maxHp);
  if (hp <= 1 || ratio <= 0.28) {
    return {
      light: '#ffb8b8',
      mid: '#e62e2e',
      dark: '#6e0909',
      text: '#ff8a8a',
      glow: 'rgba(230, 46, 46, 0.5)',
    };
  }
  if (ratio <= 0.55) {
    return {
      light: '#fff3a3',
      mid: '#f2a41f',
      dark: '#7d4104',
      text: '#ffd670',
      glow: 'rgba(242, 164, 31, 0.48)',
    };
  }
  return {
    light: '#d8ffb0',
    mid: '#39cc3d',
    dark: '#0d5918',
    text: '#88f288',
    glow: 'rgba(57, 204, 61, 0.45)',
  };
}

/**
 * Draws a sculpted 3D in-game HP Magatama jewel (勾玉)
 */
function drawInGameMagatama(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  state: 'full' | 'half' | 'empty',
  palette: HealthPalette
) {
  ctx.save();
  ctx.translate(cx, cy);
  const r = size * 0.5;

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(r * 0.14, -r * 0.9);
    ctx.bezierCurveTo(r * 0.86, -r * 0.88, r * 1.0, -r * 0.12, r * 0.64, r * 0.46);
    ctx.bezierCurveTo(r * 0.26, r * 0.98, -r * 0.46, r * 1.02, -r * 0.92, r * 0.8);
    ctx.bezierCurveTo(-r * 0.44, r * 0.56, -r * 0.12, r * 0.28, -r * 0.02, -r * 0.06);
    ctx.bezierCurveTo(-r * 0.36, -r * 0.12, -r * 0.58, -r * 0.4, -r * 0.44, -r * 0.7);
    ctx.bezierCurveTo(-r * 0.3, -r * 0.88, -r * 0.08, -r * 0.9, r * 0.14, -r * 0.9);
    ctx.closePath();
  };

  if (state === 'empty') {
    tracePath();
    ctx.fillStyle = '#1b1916';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(130, 120, 102, 0.42)';
    ctx.stroke();

    // Inner recessed dark shading
    ctx.save();
    tracePath();
    ctx.clip();
    const inner = ctx.createLinearGradient(0, -r, 0, r);
    inner.addColorStop(0, 'rgba(0,0,0,0.65)');
    inner.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = inner;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  } else {
    // Soft jewel glow behind active magatama
    ctx.save();
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 10;
    tracePath();
    const g = ctx.createRadialGradient(r * 0.22, -r * 0.36, 1, 0, 0, r * 1.22);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.24, palette.light);
    g.addColorStop(0.65, palette.mid);
    g.addColorStop(1, palette.dark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();

    if (state === 'half') {
      ctx.save();
      tracePath();
      ctx.clip();
      ctx.fillStyle = 'rgba(14, 12, 10, 0.78)';
      ctx.fillRect(0, -r * 1.2, r * 1.3, r * 2.4);
      ctx.restore();
    }

    // Glossy specular dot
    ctx.beginPath();
    ctx.ellipse(r * 0.25, -r * 0.42, r * 0.18, r * 0.11, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();

    // Crisp outer rim
    tracePath();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(10, 10, 8, 0.85)';
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a sculpted steel-silver Armor Shield icon (护甲盾牌) above the HP stack
 */
function drawArmorShield(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  armor: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(16, -13);
  ctx.lineTo(14, 3);
  ctx.quadraticCurveTo(10, 14, 0, 20);
  ctx.quadraticCurveTo(-10, 14, -14, 3);
  ctx.lineTo(-16, -13);
  ctx.closePath();

  const sg = ctx.createLinearGradient(-14, -18, 14, 18);
  sg.addColorStop(0, '#f0f5fc');
  sg.addColorStop(0.42, '#99adc4');
  sg.addColorStop(0.75, '#4b5f78');
  sg.addColorStop(1, '#263242');
  ctx.fillStyle = sg;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 8;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#e5eef7';
  ctx.stroke();

  ctx.font = '700 15px "JetBrains Mono", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(12, 18, 28, 0.9)';
  ctx.strokeText(`${armor}`, 0, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${armor}`, 0, 1);

  ctx.restore();
}

/**
 * Draws a sculpted metallic in-game faction emblem medallion (势力圆徽)
 */
function drawFactionMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  factionId: keyof typeof FACTION_THEMES,
  fontSize: number
) {
  const theme = FACTION_THEMES[factionId];
  ctx.save();

  // Outer drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#14110c';
  ctx.fill();
  ctx.restore();

  // Outer sculpted bronze-gold bezel ring
  const rimGrad = ctx.createLinearGradient(
    cx - radius,
    cy - radius,
    cx + radius,
    cy + radius
  );
  rimGrad.addColorStop(0, '#fff0bc');
  rimGrad.addColorStop(0.28, '#d4aa54');
  rimGrad.addColorStop(0.62, '#7d5b22');
  rimGrad.addColorStop(1, '#2e200b');

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Dark inner bevel ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
  ctx.fillStyle = '#120f0b';
  ctx.fill();

  // Faction enamel core fill
  const coreR = radius - 6;
  const coreGrad = ctx.createRadialGradient(
    cx - coreR * 0.25,
    cy - coreR * 0.3,
    coreR * 0.1,
    cx,
    cy,
    coreR * 1.1
  );
  coreGrad.addColorStop(0, theme.primaryLight);
  coreGrad.addColorStop(0.55, theme.primary);
  coreGrad.addColorStop(1, theme.primaryDark);

  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Upper glass highlight arc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, coreR - 1, 0, Math.PI * 2);
  ctx.clip();
  const gloss = ctx.createLinearGradient(cx, cy - coreR, cx, cy + coreR * 0.1);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.ellipse(cx, cy - coreR * 0.45, coreR * 0.9, coreR * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thin inner golden ring
  ctx.beginPath();
  ctx.arc(cx, cy, coreR - 1, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(245, 217, 146, 0.55)';
  ctx.stroke();

  // Brush calligraphy faction character
  ctx.font = `400 ${fontSize}px "Ma Shan Zheng", "Noto Serif SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3.5, fontSize * 0.12);
  ctx.strokeStyle = 'rgba(8, 7, 6, 0.94)';
  ctx.strokeText(theme.label, cx, cy + 2);

  const charGrad = ctx.createLinearGradient(cx, cy - fontSize * 0.45, cx, cy + fontSize * 0.45);
  charGrad.addColorStop(0, '#ffffff');
  charGrad.addColorStop(0.55, '#fff6dc');
  charGrad.addColorStop(1, theme.trimLight);
  ctx.fillStyle = charGrad;
  ctx.fillText(theme.label, cx, cy + 2);

  ctx.restore();
}

/**
 * Draws classical bronze corner brackets inside the portrait frame
 */
function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  const len = 18;
  const inset = 6;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'square';

  // Top-left
  ctx.beginPath();
  ctx.moveTo(x + inset, y + inset + len);
  ctx.lineTo(x + inset, y + inset);
  ctx.lineTo(x + inset + len, y + inset);
  ctx.stroke();

  // Top-right
  ctx.beginPath();
  ctx.moveTo(x + w - inset - len, y + inset);
  ctx.lineTo(x + w - inset, y + inset);
  ctx.lineTo(x + w - inset, y + inset + len);
  ctx.stroke();

  // Bottom-left
  ctx.beginPath();
  ctx.moveTo(x + inset, y + h - inset - len);
  ctx.lineTo(x + inset, y + h - inset);
  ctx.lineTo(x + inset + len, y + h - inset);
  ctx.stroke();

  // Bottom-right
  ctx.beginPath();
  ctx.moveTo(x + w - inset - len, y + h - inset);
  ctx.lineTo(x + w - inset, y + h - inset);
  ctx.lineTo(x + w - inset, y + h - inset - len);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the authentic SanGuoSha In-Game General Display Frame (局内武将展示框)
 * Clean, faithful to real SanGuoSha OL / Mobile / Ten-Year seat widget:
 * Portrait + Sculpted Frame + Faction Emblem + Vertical Name + Optional Identity + Right Vertical HP Blood Bar / Magatama + Bottom Title & HP Bar.
 */
export function renderInGamePortraitToCanvas(
  canvas: HTMLCanvasElement,
  card: GeneralCardData,
  portraitImg: HTMLImageElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = INGAME_PORTRAIT_WIDTH;
  const H = INGAME_PORTRAIT_HEIGHT;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / W, canvas.height / H);

  const theme = FACTION_THEMES[card.faction];
  const isImperial = card.faction === 'shen' || card.isLord;
  const clampedMaxHp = Math.max(1, Math.min(12, card.maxHp));
  const clampedHp = Math.max(0, Math.min(clampedMaxHp, card.hp));
  const hpPalette = getInGameHealthPalette(clampedHp, clampedMaxHp);

  const frameX = 4;
  const frameY = 4;
  const frameW = W - 8;
  const frameH = H - 8;

  // 1. Outer Dark Obsidian Frame Casing
  roundRect(ctx, frameX, frameY, frameW, frameH, 18);
  ctx.fillStyle = '#0c0b09';
  ctx.fill();

  // 2. Sculpted 3D Antique Bronze / Imperial Gold Outer Border
  const borderGrad = ctx.createLinearGradient(0, 0, W, H);
  if (isImperial) {
    borderGrad.addColorStop(0, '#fff2bc');
    borderGrad.addColorStop(0.22, '#d9ab4c');
    borderGrad.addColorStop(0.5, '#8a6219');
    borderGrad.addColorStop(0.78, '#e3bc64');
    borderGrad.addColorStop(1, '#4a320a');
  } else {
    borderGrad.addColorStop(0, '#e3ca8f');
    borderGrad.addColorStop(0.24, '#9e7e46');
    borderGrad.addColorStop(0.52, '#574323');
    borderGrad.addColorStop(0.78, '#b59457');
    borderGrad.addColorStop(1, '#362814');
  }
  roundRect(ctx, frameX + 4, frameY + 4, frameW - 8, frameH - 8, 15);
  ctx.fillStyle = borderGrad;
  ctx.fill();

  // Inner dark recessed bezel
  const innerX = 16;
  const innerY = 16;
  const innerW = W - 32;
  const innerH = H - 32;
  roundRect(ctx, innerX - 2, innerY - 2, innerW + 4, innerH + 4, 12);
  ctx.fillStyle = '#0b0a08';
  ctx.fill();

  // 3. Full-Bleed Clipped General Portrait Interior
  ctx.save();
  roundRect(ctx, innerX, innerY, innerW, innerH, 10);
  ctx.clip();

  // Fallback faction gradient background when no image
  const fallbackBg = ctx.createRadialGradient(
    W * 0.5,
    H * 0.42,
    40,
    W * 0.5,
    H * 0.5,
    H * 0.6
  );
  fallbackBg.addColorStop(0, theme.primary);
  fallbackBg.addColorStop(1, theme.primaryDark);
  ctx.fillStyle = fallbackBg;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  // Render User Portrait with independent inGameImageTransform
  const tf = card.inGameImageTransform ?? card.imageTransform;
  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    const { x, y, scale, rotation, brightness, contrast } = tf;
    const imgRatio = portraitImg.naturalWidth / portraitImg.naturalHeight;
    const boxRatio = innerW / innerH;
    let drawW: number;
    let drawH: number;
    if (imgRatio > boxRatio) {
      drawH = innerH;
      drawW = innerH * imgRatio;
    } else {
      drawW = innerW;
      drawH = innerW / imgRatio;
    }

    ctx.save();
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
    ctx.translate(
      innerX + innerW * 0.5 + x * (innerW / 680),
      innerY + innerH * 0.48 + y * (innerH / 920)
    );
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.drawImage(portraitImg, -drawW * 0.5, -drawH * 0.48, drawW, drawH);
    ctx.restore();
  }

  // Optional radial vignette matching slider
  if (tf.vignette > 0) {
    const vAlpha = Math.min(0.85, (tf.vignette / 100) * 0.72);
    const vig = ctx.createRadialGradient(
      W * 0.5,
      H * 0.46,
      innerW * 0.34,
      W * 0.5,
      H * 0.48,
      innerH * 0.62
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(6,5,4,${vAlpha.toFixed(2)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(innerX, innerY, innerW, innerH);
  }

  // Dying/0-HP desaturated dark tint like real SanGuoSha
  if (clampedHp <= 0) {
    ctx.fillStyle = 'rgba(18, 12, 10, 0.48)';
    ctx.fillRect(innerX, innerY, innerW, innerH);
  }

  // Subtle top vignette
  const topVig = ctx.createLinearGradient(0, innerY, 0, innerY + 120);
  topVig.addColorStop(0, 'rgba(8, 7, 6, 0.52)');
  topVig.addColorStop(1, 'rgba(8, 7, 6, 0)');
  ctx.fillStyle = topVig;
  ctx.fillRect(innerX, innerY, innerW, 120);

  // Subtle right-edge contrast scrim behind HP magatama stack
  const rightVig = ctx.createLinearGradient(innerX + innerW - 88, 0, innerX + innerW, 0);
  rightVig.addColorStop(0, 'rgba(8, 7, 6, 0)');
  rightVig.addColorStop(1, 'rgba(8, 7, 6, 0.58)');
  ctx.fillStyle = rightVig;
  ctx.fillRect(innerX + innerW - 88, innerY + 140, 88, innerH - 190);

  // 4. Left Translucent Vertical Nameplate Ribbon (经典局内竖排武将名栏)
  const nameChars = Array.from(card.name.trim() || '无名');
  const charCount = nameChars.length;
  const charSize =
    charCount <= 2 ? 48 : charCount === 3 ? 42 : charCount === 4 ? 35 : 29;
  const charStep = charSize + 8;
  const hasPrefix = Boolean(card.prefixBadge.trim());
  const ribbonX = innerX + 12;
  const ribbonW = 68;
  const ribbonCenterX = ribbonX + ribbonW * 0.5;
  const nameStartY = hasPrefix ? 168 : 134;
  const ribbonBottomY = Math.min(
    innerY + innerH - 86,
    nameStartY + charCount * charStep + 26
  );

  // Dark vertical lacquer strip fading softly downward
  const ribGrad = ctx.createLinearGradient(0, innerY + 42, 0, ribbonBottomY + 24);
  ribGrad.addColorStop(0, 'rgba(10, 9, 8, 0.84)');
  ribGrad.addColorStop(0.76, 'rgba(12, 10, 8, 0.72)');
  ribGrad.addColorStop(1, 'rgba(12, 10, 8, 0)');
  ctx.fillStyle = ribGrad;
  ctx.fillRect(ribbonX, innerY + 42, ribbonW, ribbonBottomY - innerY - 18);

  // Delicate vertical gold hairlines framing the nameplate ribbon
  const lineGrad = ctx.createLinearGradient(0, innerY + 52, 0, ribbonBottomY + 18);
  lineGrad.addColorStop(0, 'rgba(232, 198, 122, 0.58)');
  lineGrad.addColorStop(0.75, 'rgba(232, 198, 122, 0.3)');
  lineGrad.addColorStop(1, 'rgba(232, 198, 122, 0)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(ribbonX + 0.6, innerY + 52);
  ctx.lineTo(ribbonX + 0.6, ribbonBottomY + 18);
  ctx.moveTo(ribbonX + ribbonW - 0.6, innerY + 52);
  ctx.lineTo(ribbonX + ribbonW - 0.6, ribbonBottomY + 18);
  ctx.stroke();

  // Optional Prefix Seal (界 / 谋 / 神 / SP) right below faction medallion
  if (hasPrefix) {
    const prefixText = card.prefixBadge.trim().slice(0, 2);
    const pw = prefixText.length > 1 ? 42 : 32;
    const ph = 28;
    const px = ribbonCenterX - pw * 0.5;
    const py = 114;

    roundRect(ctx, px, py, pw, ph, 5);
    const pg = ctx.createLinearGradient(px, py, px, py + ph);
    pg.addColorStop(0, '#96281c');
    pg.addColorStop(1, '#54120b');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#f2cc72';
    ctx.stroke();

    ctx.font = '700 16px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(prefixText, ribbonCenterX, py + ph * 0.5 + 0.5);
  }

  // Vertical General Name (uses user-selected nameFont)
  ctx.font = resolveCanvasFont(card.typography.nameFont, charSize, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  nameChars.forEach((ch, idx) => {
    const cy = nameStartY + idx * charStep + charSize * 0.42;
    if (cy > innerY + innerH - 86) return;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
    ctx.lineWidth = Math.max(4.5, charSize * 0.13);
    ctx.strokeStyle = '#090806';
    ctx.strokeText(ch, ribbonCenterX, cy);
    ctx.restore();

    const textGrad = ctx.createLinearGradient(
      ribbonCenterX,
      cy - charSize * 0.45,
      ribbonCenterX,
      cy + charSize * 0.45
    );
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.7, '#faf5e8');
    textGrad.addColorStop(1, '#dfd2b5');
    ctx.fillStyle = textGrad;
    ctx.fillText(ch, ribbonCenterX, cy);
  });

  // 5. Bottom Slim In-Game Status Bar (称号 + 血量数值 + 经典血条)
  const barH = 66;
  const barY = innerY + innerH - barH;
  const barGrad = ctx.createLinearGradient(0, barY - 22, 0, innerY + innerH);
  barGrad.addColorStop(0, 'rgba(10, 9, 8, 0)');
  barGrad.addColorStop(0.28, 'rgba(12, 10, 9, 0.84)');
  barGrad.addColorStop(1, 'rgba(8, 7, 6, 0.96)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(innerX, barY - 22, innerW, barH + 22);

  // Subtle top golden divider above status bar
  const divGrad = ctx.createLinearGradient(innerX + 16, 0, innerX + innerW - 16, 0);
  divGrad.addColorStop(0, 'rgba(218, 182, 102, 0.08)');
  divGrad.addColorStop(0.2, 'rgba(218, 182, 102, 0.5)');
  divGrad.addColorStop(0.8, 'rgba(218, 182, 102, 0.5)');
  divGrad.addColorStop(1, 'rgba(218, 182, 102, 0.08)');
  ctx.strokeStyle = divGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX + 14, barY + 2);
  ctx.lineTo(innerX + innerW - 14, barY + 2);
  ctx.stroke();

  // Left: General Epithet / Title (uses user-selected titleFont)
  const subtitle = card.title.trim() || theme.fullName;
  ctx.font = resolveCanvasFont(card.typography.titleFont, 22, false);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(subtitle, innerX + 18, barY + 25);
  ctx.fillStyle = '#ecd088';
  ctx.fillText(subtitle, innerX + 18, barY + 25);

  // Right: Crisp Numeric HP + Armor Status Readout
  const hpLabel = `${clampedHp} / ${clampedMaxHp}`;
  ctx.font = '700 18px "JetBrains Mono", "Noto Sans SC", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = hpPalette.text;
  ctx.fillText(hpLabel, innerX + innerW - 18, barY + 25);

  if (card.armor > 0) {
    const hpW = ctx.measureText(hpLabel).width;
    ctx.font = '600 14px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#b9d2eb';
    ctx.fillText(`护甲 +${card.armor}`, innerX + innerW - 28 - hpW, barY + 25);
  }

  // Sleek Recessed Blood Progress Bar (血条) at bottom of status strip
  const trackX = innerX + 18;
  const trackY = innerY + innerH - 18;
  const trackW = innerW - 36;
  const trackH = 8;
  const fillRatio = Math.max(0, Math.min(1, clampedHp / clampedMaxHp));

  roundRect(ctx, trackX, trackY, trackW, trackH, 4);
  ctx.fillStyle = 'rgba(28, 25, 22, 0.95)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(216, 181, 102, 0.3)';
  ctx.stroke();

  if (fillRatio > 0) {
    const fillW = Math.max(10, trackW * fillRatio);
    ctx.save();
    roundRect(ctx, trackX + 1, trackY + 1, fillW - 2, trackH - 2, 3);
    const barFill = ctx.createLinearGradient(trackX, trackY, trackX + fillW, trackY);
    barFill.addColorStop(0, hpPalette.dark);
    barFill.addColorStop(0.55, hpPalette.mid);
    barFill.addColorStop(1, hpPalette.light);
    ctx.fillStyle = barFill;
    ctx.shadowColor = hpPalette.glow;
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();
  }

  // 6. Right-Edge Vertical Magatama HP Column (真实局内右侧由下向上堆叠体力勾玉)
  const hpColCenterX = innerX + innerW - 36;
  const hpBottomAnchorY = barY - 22;

  if (clampedMaxHp <= 5) {
    const totalSlots = Math.ceil(clampedMaxHp);
    const magSize = totalSlots === 5 ? 34 : 38;
    const step = magSize + 8;
    const troughH = totalSlots * step + 14;
    const troughY = hpBottomAnchorY - troughH + 16;

    // Slim dark recessed jewel trough
    roundRect(ctx, hpColCenterX - 24, troughY, 48, troughH, 24);
    ctx.fillStyle = 'rgba(10, 9, 8, 0.68)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(216, 181, 102, 0.35)';
    ctx.stroke();

    // Draw magatama bottom-to-top (authentic SanGuoSha: active HP glows from bottom upward!)
    for (let i = 0; i < totalSlots; i++) {
      let state: 'full' | 'half' | 'empty' = 'empty';
      if (clampedHp >= i + 1) state = 'full';
      else if (clampedHp >= i + 0.5) state = 'half';

      const cy = hpBottomAnchorY - i * step - magSize * 0.25;
      drawInGameMagatama(ctx, hpColCenterX, cy, magSize, state, hpPalette);
    }

    // Armor shield right above HP trough
    if (card.armor > 0) {
      drawArmorShield(ctx, hpColCenterX, troughY - 26, card.armor);
    }
  } else {
    // High-HP Boss compact mode (just like real SanGuoSha for 6+ HP generals)
    const troughH = 128;
    const troughY = hpBottomAnchorY - troughH + 16;
    roundRect(ctx, hpColCenterX - 25, troughY, 50, troughH, 25);
    ctx.fillStyle = 'rgba(10, 9, 8, 0.78)';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(216, 181, 102, 0.45)';
    ctx.stroke();

    // Numeric stack above a single large glowing magatama
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 20px "JetBrains Mono", sans-serif';
    ctx.fillStyle = hpPalette.text;
    ctx.fillText(`${clampedHp}`, hpColCenterX, troughY + 24);

    ctx.strokeStyle = 'rgba(232, 198, 122, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hpColCenterX - 13, troughY + 40);
    ctx.lineTo(hpColCenterX + 13, troughY + 40);
    ctx.stroke();

    ctx.font = '600 17px "JetBrains Mono", sans-serif';
    ctx.fillStyle = '#c8c0b0';
    ctx.fillText(`${clampedMaxHp}`, hpColCenterX, troughY + 56);

    drawInGameMagatama(
      ctx,
      hpColCenterX,
      troughY + 96,
      40,
      clampedHp > 0 ? 'full' : 'empty',
      hpPalette
    );

    if (card.armor > 0) {
      drawArmorShield(ctx, hpColCenterX, troughY - 26, card.armor);
    }
  }

  // Subtle bronze corner accents inside portrait frame
  drawCornerBrackets(ctx, innerX, innerY, innerW, innerH, 'rgba(232, 198, 122, 0.42)');

  ctx.restore(); // End inner portrait clip

  // 7. Thin Inner Faction Metallic Rim around Portrait Window
  roundRect(ctx, innerX, innerY, innerW, innerH, 10);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = isImperial ? '#f5d276' : theme.trimLight;
  ctx.stroke();

  // 8. Top-Left Sculpted Faction Medallion (Overlaps corner slightly like real SanGuoSha!)
  drawFactionMedallion(ctx, 62, 62, 37, card.faction, 44);

  // Optional Dual-Faction Secondary Crest
  if (card.dualFaction) {
    drawFactionMedallion(ctx, 96, 88, 18, card.dualFaction, 22);
  }

  // 9. Top-Right Optional Identity Badge (主 / 忠 / 反 / 内)
  const idKey = card.inGameIdentity ?? 'none';
  if (idKey !== 'none') {
    const idMeta = IDENTITY_META[idKey];
    const badgeSize = 46;
    const bx = W - 24 - badgeSize;
    const by = 24;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    roundRect(ctx, bx, by, badgeSize, badgeSize, 9);
    ctx.fillStyle = idMeta.bg;
    ctx.fill();
    ctx.restore();

    roundRect(ctx, bx, by, badgeSize, badgeSize, 9);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = idMeta.border;
    ctx.stroke();

    roundRect(ctx, bx + 3.5, by + 3.5, badgeSize - 7, badgeSize - 7, 6);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.35)';
    ctx.stroke();

    ctx.font = '700 24px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.strokeText(idMeta.short, bx + badgeSize * 0.5, by + badgeSize * 0.5 + 1);
    ctx.fillStyle = idMeta.text;
    ctx.fillText(idMeta.short, bx + badgeSize * 0.5, by + badgeSize * 0.5 + 1);
  }

  ctx.restore();
}
