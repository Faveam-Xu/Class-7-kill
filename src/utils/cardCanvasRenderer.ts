import { FACTION_THEMES, FONT_OPTIONS } from '../data/presets';
import type { CardFontId, CardSkill, FactionTheme, GeneralCardData } from '../types/card';

export function resolveCanvasFont(
  fontId: CardFontId | undefined,
  size: number,
  bold = false
): string {
  const opt = FONT_OPTIONS[fontId ?? 'brush'] ?? FONT_OPTIONS.brush;
  const weight = bold ? opt.boldWeight : opt.defaultWeight;
  return `${weight} ${Math.round(size)}px ${opt.cssFamily}`;
}

export const CARD_BASE_WIDTH = 840;
export const CARD_BASE_HEIGHT = 1192;

interface StyledToken {
  text: string;
  color: string;
  bold: boolean;
}

interface WrappedLine {
  tokens: StyledToken[];
  indent: number;
}

interface MeasuredSkillBlock {
  skill: CardSkill;
  lines: WrappedLine[];
  height: number;
}

// Cache subtle Xuan-paper grain texture
let cachedParchmentCanvas: HTMLCanvasElement | null = null;
// Cache embossed Chinese cloud-brocade tile per faction key
const brocadeCache = new Map<string, HTMLCanvasElement>();

function getParchmentTexture(): HTMLCanvasElement {
  if (cachedParchmentCanvas) return cachedParchmentCanvas;

  const tex = document.createElement('canvas');
  tex.width = 360;
  tex.height = 360;
  const tctx = tex.getContext('2d');
  if (!tctx) return tex;

  const bg = tctx.createLinearGradient(0, 0, 360, 360);
  bg.addColorStop(0, '#eeece0');
  bg.addColorStop(0.5, '#e5e2d2');
  bg.addColorStop(1, '#dcd8c5');
  tctx.fillStyle = bg;
  tctx.fillRect(0, 0, 360, 360);

  let seed = 4096;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2200; i++) {
    const x = rand() * 360;
    const y = rand() * 360;
    const r = rand() * 1.3 + 0.35;
    tctx.fillStyle =
      rand() > 0.5
        ? `rgba(92, 86, 68, ${(rand() * 0.045).toFixed(3)})`
        : `rgba(255, 255, 250, ${(rand() * 0.08).toFixed(3)})`;
    tctx.fillRect(x, y, r, r);
  }

  cachedParchmentCanvas = tex;
  return tex;
}

/**
 * Generates an embossed repeating traditional Chinese cloud-scroll relief tile (雕花云纹底纹)
 * used inside the left vertical nameplate bar and the narrow right frame rail.
 */
function getCloudBrocadeTile(
  primaryDark: string,
  primary: string,
  primaryLight: string,
  trimLight: string
): HTMLCanvasElement {
  const key = `${primaryDark}|${primary}|${primaryLight}|${trimLight}`;
  const cached = brocadeCache.get(key);
  if (cached) return cached;

  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 96;
  const tctx = tile.getContext('2d');
  if (!tctx) return tile;

  // Deep recessed faction base
  const g = tctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, primaryDark);
  g.addColorStop(0.35, primary);
  g.addColorStop(0.65, primary);
  g.addColorStop(1, primaryDark);
  tctx.fillStyle = g;
  tctx.fillRect(0, 0, 64, 96);

  // Embossed interlocking ruyi cloud scrolls (upper & lower staggered)
  const drawScroll = (cx: number, cy: number, flipX: number) => {
    tctx.save();
    tctx.translate(cx, cy);
    tctx.scale(flipX, 1);

    // Shadow bevel
    tctx.beginPath();
    tctx.moveTo(-24, -18);
    tctx.bezierCurveTo(-4, -26, 22, -16, 18, 0);
    tctx.bezierCurveTo(14, 14, -8, 12, -6, 2);
    tctx.bezierCurveTo(-4, -5, 6, -4, 6, 2);
    tctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    tctx.lineWidth = 6;
    tctx.lineCap = 'round';
    tctx.stroke();

    // Raised faction relief
    tctx.strokeStyle = primaryLight;
    tctx.lineWidth = 3.8;
    tctx.stroke();

    // Top specular ridge
    tctx.strokeStyle = `${trimLight}88`;
    tctx.lineWidth = 1.4;
    tctx.stroke();

    // Secondary trailing swirl tail
    tctx.beginPath();
    tctx.moveTo(-22, 16);
    tctx.bezierCurveTo(-4, 24, 18, 22, 24, 10);
    tctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    tctx.lineWidth = 4.2;
    tctx.stroke();
    tctx.strokeStyle = `${trimLight}66`;
    tctx.lineWidth = 2;
    tctx.stroke();

    tctx.restore();
  };

  drawScroll(32, 24, 1);
  drawScroll(32, 72, -1);

  brocadeCache.set(key, tile);
  return tile;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Traces the authentic Chinese notched-corner rectangle (内凹缺角矩形) for the skill panel
 */
function traceNotchedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  notch: number
) {
  const n = Math.min(notch, w * 0.2, h * 0.2);
  ctx.beginPath();
  ctx.moveTo(x + n, y);
  ctx.lineTo(x + w - n, y);
  ctx.lineTo(x + w - n, y + n);
  ctx.lineTo(x + w, y + n);
  ctx.lineTo(x + w, y + h - n);
  ctx.lineTo(x + w - n, y + h - n);
  ctx.lineTo(x + w - n, y + h);
  ctx.lineTo(x + n, y + h);
  ctx.lineTo(x + n, y + h - n);
  ctx.lineTo(x, y + h - n);
  ctx.lineTo(x, y + n);
  ctx.lineTo(x + n, y + n);
  ctx.closePath();
}

/**
 * Renders the lush, rich painterly atmospheric frame backdrop along the left margin
 * and top header bar (dappled sunlit forest / mist / ember texture matching real physical cards).
 */
function drawAtmosphericFrameBackdrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: FactionTheme,
  dualTheme: FactionTheme | null,
  isShen: boolean
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Deep atmospheric base gradient
  const baseGrad = ctx.createLinearGradient(x, y, x + w * 0.75, y + h);
  if (dualTheme) {
    baseGrad.addColorStop(0, theme.primary);
    baseGrad.addColorStop(0.45, theme.primaryDark);
    baseGrad.addColorStop(0.55, dualTheme.primaryDark);
    baseGrad.addColorStop(1, dualTheme.primary);
  } else if (isShen) {
    baseGrad.addColorStop(0, '#2e220f');
    baseGrad.addColorStop(0.35, '#120d06');
    baseGrad.addColorStop(0.7, '#2a1e0d');
    baseGrad.addColorStop(1, '#0d0a05');
  } else {
    baseGrad.addColorStop(0, theme.primary);
    baseGrad.addColorStop(0.24, theme.primaryDark);
    baseGrad.addColorStop(0.65, theme.primaryDark);
    baseGrad.addColorStop(1, '#090c08');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(x, y, w, h);

  // Deterministic painterly dappled light bokeh & natural foliage/mist texture
  let seed = 9173;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Bright painterly light pools along left margin (x=38..110) and top bar (y=38..115)
  for (let i = 0; i < 95; i++) {
    const isLeft = i < 58;
    const px = isLeft ? x + rand() * 88 : x + rand() * 540;
    const py = isLeft ? y + rand() * h : y + rand() * 86;
    const rad = rand() * 54 + 14;
    const g = ctx.createRadialGradient(px, py, 1, px, py, rad);
    const kind = rand();
    if (kind > 0.62) {
      g.addColorStop(0, `${theme.frameHighlight}80`);
      g.addColorStop(0.5, `${theme.primaryLight}33`);
      g.addColorStop(1, `${theme.primary}00`);
    } else if (kind > 0.25) {
      g.addColorStop(0, `${theme.primaryLight}70`);
      g.addColorStop(1, `${theme.primary}00`);
    } else {
      g.addColorStop(0, `${theme.primaryDark}cc`);
      g.addColorStop(1, `${theme.primaryDark}00`);
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine sunlit leaf/mist dappled highlights on left strip and top-left corner
  for (let i = 0; i < 240; i++) {
    const isLeft = i < 165;
    const px = isLeft ? x + rand() * 72 : x + rand() * 480;
    const py = isLeft ? y + rand() * h : y + rand() * 82;
    const rx = rand() * 6.5 + 1.5;
    const ry = rand() * 3.5 + 1;
    const angle = rand() * Math.PI;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle =
      rand() > 0.45
        ? `rgba(255, 255, 238, ${(rand() * 0.28 + 0.05).toFixed(3)})`
        : `${theme.frameHighlight}55`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle dark shadow wash across top-right behind the cloud & top edge depth
  const topRightDark = ctx.createLinearGradient(x + 360, y, x + w, y + 100);
  topRightDark.addColorStop(0, 'rgba(0,0,0,0)');
  topRightDark.addColorStop(1, 'rgba(4, 6, 4, 0.72)');
  ctx.fillStyle = topRightDark;
  ctx.fillRect(x + 360, y, w - 360, 115);

  ctx.restore();
}

/**
 * Draws a 3D beveled architectural frame band along a polyline or closed path
 * (simulating real carved jade/bronze molding instead of flat CSS lines).
 */
function stroke3DBevelPath(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  outerDarkWidth: number,
  midWidth: number,
  highlightWidth: number,
  lightCol: string,
  midCol: string,
  darkCol: string
) {
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'square';

  // Crisp outer ink shadow
  traceFn();
  ctx.lineWidth = outerDarkWidth;
  ctx.strokeStyle = '#090c08';
  ctx.stroke();

  // Midtone beveled body
  traceFn();
  ctx.lineWidth = midWidth;
  ctx.strokeStyle = midCol;
  ctx.stroke();

  // Luminous upper highlight ridge
  ctx.save();
  ctx.translate(-0.8, -0.8);
  traceFn();
  ctx.lineWidth = highlightWidth;
  ctx.strokeStyle = lightCol;
  ctx.stroke();
  ctx.restore();

  // Subtle dark core bevel line
  ctx.save();
  ctx.translate(1.2, 1.2);
  traceFn();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = `${darkCol}bb`;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Draws the sculpted 3D bas-relief Chinese Auspicious Cloud ornament (右上角祥云浮雕)
 * matching the layered celadon/jade clouds in Image 1.
 */
function drawSculptedTopRightCloud(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  topY: number,
  theme: FactionTheme,
  useGold: boolean
) {
  ctx.save();

  const lightCol = useGold ? '#fff3c4' : theme.cloudLight;
  const midCol = useGold ? '#c99636' : theme.cloudMid;
  const creviceCol = useGold ? '#422c07' : theme.primaryDark;

  // 1) Upper sweeping cloud ribbon (extends left along the top border)
  const traceUpperRibbon = () => {
    ctx.beginPath();
    ctx.moveTo(rightX - 270, topY);
    ctx.lineTo(rightX, topY);
    ctx.lineTo(rightX, topY + 72);
    ctx.bezierCurveTo(
      rightX - 42,
      topY + 86,
      rightX - 96,
      topY + 76,
      rightX - 144,
      topY + 52
    );
    ctx.bezierCurveTo(
      rightX - 188,
      topY + 30,
      rightX - 234,
      topY + 12,
      rightX - 270,
      topY
    );
    ctx.closePath();
  };

  // 2) Lower-right plump sculpted auspicious cloud head curling into the portrait corner
  const traceLowerCloud = () => {
    ctx.beginPath();
    ctx.moveTo(rightX, topY + 46);
    ctx.lineTo(rightX, topY + 156);
    ctx.bezierCurveTo(
      rightX - 16,
      topY + 162,
      rightX - 42,
      topY + 160,
      rightX - 58,
      topY + 140
    );
    ctx.bezierCurveTo(
      rightX - 78,
      topY + 142,
      rightX - 102,
      topY + 120,
      rightX - 92,
      topY + 94
    );
    ctx.bezierCurveTo(
      rightX - 108,
      topY + 74,
      rightX - 94,
      topY + 48,
      rightX - 66,
      topY + 48
    );
    ctx.bezierCurveTo(
      rightX - 46,
      topY + 36,
      rightX - 18,
      topY + 38,
      rightX,
      topY + 46
    );
    ctx.closePath();
  };

  // Soft cast shadow behind clouds
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.56)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = -3;
  ctx.shadowOffsetY = 5;
  traceUpperRibbon();
  ctx.fillStyle = midCol;
  ctx.fill();
  traceLowerCloud();
  ctx.fill();
  ctx.restore();

  // Fill upper ribbon with sculpted 3D gradient
  const upperGrad = ctx.createLinearGradient(rightX - 220, topY, rightX - 10, topY + 72);
  upperGrad.addColorStop(0, lightCol);
  upperGrad.addColorStop(0.55, midCol);
  upperGrad.addColorStop(1, lightCol);
  traceUpperRibbon();
  ctx.fillStyle = upperGrad;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#11160f';
  ctx.stroke();

  // Upper carved cloud spiral groove
  ctx.beginPath();
  ctx.moveTo(rightX - 225, topY + 6);
  ctx.bezierCurveTo(
    rightX - 154,
    topY + 34,
    rightX - 64,
    topY + 46,
    rightX - 26,
    topY + 26
  );
  ctx.bezierCurveTo(
    rightX - 10,
    topY + 18,
    rightX - 28,
    topY + 6,
    rightX - 46,
    topY + 14
  );
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = creviceCol;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Fill lower plump cloud with smooth radial 3D relief shading
  const lowerGrad = ctx.createRadialGradient(
    rightX - 38,
    topY + 90,
    8,
    rightX - 44,
    topY + 105,
    78
  );
  lowerGrad.addColorStop(0, '#ffffff');
  lowerGrad.addColorStop(0.35, lightCol);
  lowerGrad.addColorStop(0.82, midCol);
  lowerGrad.addColorStop(1, creviceCol);
  traceLowerCloud();
  ctx.fillStyle = lowerGrad;
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#11160f';
  ctx.stroke();

  // Inner cloud spiral swirl carvings (authentic traditional Ruyi cloud curls)
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = creviceCol;

  // Main center spiral
  ctx.beginPath();
  ctx.moveTo(rightX - 8, topY + 72);
  ctx.bezierCurveTo(
    rightX - 36,
    topY + 62,
    rightX - 74,
    topY + 80,
    rightX - 66,
    topY + 106
  );
  ctx.bezierCurveTo(
    rightX - 58,
    topY + 126,
    rightX - 30,
    topY + 126,
    rightX - 26,
    topY + 108
  );
  ctx.bezierCurveTo(
    rightX - 24,
    topY + 96,
    rightX - 42,
    topY + 94,
    rightX - 42,
    topY + 104
  );
  ctx.stroke();

  // Lower secondary curl
  ctx.beginPath();
  ctx.moveTo(rightX - 16, topY + 136);
  ctx.bezierCurveTo(
    rightX - 36,
    topY + 146,
    rightX - 52,
    topY + 142,
    rightX - 52,
    topY + 128
  );
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Crisp highlight edge on top of lower swirl
  ctx.beginPath();
  ctx.moveTo(rightX - 16, topY + 66);
  ctx.bezierCurveTo(rightX - 42, topY + 58, rightX - 72, topY + 74, rightX - 68, topY + 96);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a sleek, jewel-like authentic SanGuoSha Magatama (勾玉) matching Image 1:
 * Compact plump jade comma with luminous subsurface lighting, bright upper specular sheen,
 * and soft cast shadow — NO thick black cartoon outline!
 */
function drawAuthenticMagatama(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  state: 'full' | 'half' | 'empty',
  theme: FactionTheme,
  useGold: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);

  const r = size * 0.52;

  // Sleek plump tilted comma silhouette matching Image 1
  const traceMagatama = () => {
    ctx.beginPath();
    ctx.moveTo(r * 0.14, -r * 0.9);
    ctx.bezierCurveTo(r * 0.84, -r * 0.88, r * 1.0, -r * 0.14, r * 0.64, r * 0.44);
    ctx.bezierCurveTo(r * 0.28, r * 0.98, -r * 0.44, r * 1.04, -r * 0.92, r * 0.8);
    ctx.bezierCurveTo(-r * 0.44, r * 0.56, -r * 0.12, r * 0.28, -r * 0.04, -r * 0.06);
    ctx.bezierCurveTo(-r * 0.34, -r * 0.12, -r * 0.56, -r * 0.38, -r * 0.44, -r * 0.68);
    ctx.bezierCurveTo(-r * 0.32, -r * 0.88, -r * 0.08, -r * 0.9, r * 0.14, -r * 0.9);
    ctx.closePath();
  };

  // Deep realistic contact drop shadow onto the dark top border
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 1.5;
  ctx.shadowOffsetY = 3.5;
  traceMagatama();
  ctx.fillStyle = '#080a07';
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceMagatama();
  ctx.clip();

  const fillEmpty = () => {
    const emptyGrad = ctx.createRadialGradient(r * 0.15, -r * 0.25, 1, 0, 0, r * 1.25);
    emptyGrad.addColorStop(0, '#4a4740');
    emptyGrad.addColorStop(0.55, '#24221e');
    emptyGrad.addColorStop(1, '#0d0c0a');
    ctx.fillStyle = emptyGrad;
    ctx.fillRect(-r * 1.25, -r * 1.25, r * 2.5, r * 2.5);
  };

  const fillJewel = () => {
    const jLight = useGold ? '#fff9c4' : theme.jadeLight;
    const jMid = useGold ? '#ebaf2f' : theme.jadeMid;
    const jDark = useGold ? '#6e4505' : theme.jadeDark;

    // Luminous translucent jade core
    const grad = ctx.createRadialGradient(r * 0.22, -r * 0.35, r * 0.05, r * 0.12, r * 0.05, r * 1.25);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.24, jLight);
    grad.addColorStop(0.62, jMid);
    grad.addColorStop(1, jDark);
    ctx.fillStyle = grad;
    ctx.fillRect(-r * 1.25, -r * 1.25, r * 2.5, r * 2.5);

    // Curved glassy specular highlight along the upper right shoulder
    ctx.beginPath();
    ctx.ellipse(r * 0.24, -r * 0.44, r * 0.32, r * 0.15, 0.38, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();

    // Subtle secondary rim bounce along inner curve
    ctx.beginPath();
    ctx.arc(r * 0.12, r * 0.36, r * 0.38, 0.4, 2.2);
    ctx.strokeStyle = 'rgba(255, 255, 235, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  if (state === 'empty') {
    fillEmpty();
  } else if (state === 'full') {
    fillJewel();
  } else {
    // Half HP (阴阳鱼半血)
    fillEmpty();
    ctx.save();
    ctx.beginPath();
    ctx.rect(-r * 1.3, -r * 1.3, r * 1.35, r * 2.6);
    ctx.clip();
    fillJewel();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(0, r * 1.1);
    ctx.strokeStyle = '#fff0a8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();

  // Delicate dark jewel rim (thin & refined, never cartoonish!)
  traceMagatama();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(10, 14, 8, 0.78)';
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws metallic silver Armor Shield (护甲值) next to magatama
 */
function drawArmorShield(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  armor: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  const w = size * 0.84;
  const h = size * 0.94;

  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;

  ctx.beginPath();
  ctx.moveTo(0, -h * 0.5);
  ctx.lineTo(w * 0.5, -h * 0.32);
  ctx.lineTo(w * 0.44, h * 0.12);
  ctx.quadraticCurveTo(w * 0.32, h * 0.42, 0, h * 0.54);
  ctx.quadraticCurveTo(-w * 0.32, h * 0.42, -w * 0.44, h * 0.12);
  ctx.lineTo(-w * 0.5, -h * 0.32);
  ctx.closePath();

  const shieldGrad = ctx.createLinearGradient(-w * 0.4, -h * 0.5, w * 0.4, h * 0.5);
  shieldGrad.addColorStop(0, '#f2f6fc');
  shieldGrad.addColorStop(0.45, '#95a6bf');
  shieldGrad.addColorStop(1, '#3b485c');
  ctx.fillStyle = shieldGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#12151c';
  ctx.stroke();

  ctx.font = `700 ${Math.round(size * 0.56)}px "JetBrains Mono", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.88)';
  ctx.strokeText(String(armor), 0, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(armor), 0, 2);

  ctx.restore();
}

/**
 * Draws the expressive brush-calligraphy Faction Character in top-left corner (e.g. 吴)
 */
function drawTopLeftFactionCalligraphy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  primary: FactionTheme,
  secondary: FactionTheme | null,
  isLord: boolean
) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const drawChar = (char: string, x: number, y: number, size: number, tintBottom: string) => {
    ctx.font = `400 ${size}px "Ma Shan Zheng", "Noto Serif SC", serif`;

    // Soft atmospheric ink glow behind brush strokes
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 5;
    ctx.lineWidth = Math.max(5.5, size * 0.068);
    ctx.strokeStyle = '#0a0f08';
    ctx.strokeText(char, x, y);
    ctx.restore();

    // Crisp tight ink contour
    ctx.lineWidth = Math.max(5.5, size * 0.068);
    ctx.strokeStyle = '#0a0f08';
    ctx.strokeText(char, x, y);

    // Bright pale ivory-to-faction brush fill
    const grad = ctx.createLinearGradient(x, y - size * 0.45, x, y + size * 0.45);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, isLord ? '#fff2b5' : '#f2f7e4');
    grad.addColorStop(1, isLord ? '#e3ae38' : tintBottom);
    ctx.fillStyle = grad;
    ctx.fillText(char, x, y);
  };

  if (!secondary) {
    drawChar(primary.label, cx, cy, 122, primary.sealTint);
  } else {
    drawChar(primary.label, cx - 22, cy - 14, 74, primary.sealTint);
    drawChar(secondary.label, cx + 26, cy + 20, 70, secondary.sealTint);
  }

  ctx.restore();
}

/**
 * Draws vertical calligraphy with optional slight horizontal condensation (matching real plaques)
 */
function drawVerticalCalligraphy(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  fontSize: number,
  stepY: number,
  fontFamily: string,
  fillTop: string,
  fillMid: string,
  fillBottom: string,
  strokeWidth: number,
  strokeColor: string,
  scaleX = 1
) {
  const chars = Array.from(text);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontFamily;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  chars.forEach((ch, idx) => {
    const cy = startY + idx * stepY;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scaleX, 1);

    // Soft cast shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 3;
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(ch, 0, 0);
    ctx.restore();

    // Crisp outer ink outline
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(ch, 0, 0);

    // Vertical gradient fill
    const grad = ctx.createLinearGradient(0, -fontSize * 0.48, 0, fontSize * 0.48);
    grad.addColorStop(0, fillTop);
    grad.addColorStop(0.52, fillMid);
    grad.addColorStop(1, fillBottom);
    ctx.fillStyle = grad;
    ctx.fillText(ch, 0, 0);

    ctx.restore();
  });

  ctx.restore();
}

/**
 * Tokenizes skill text with authentic red/black suits & bolded tags/card names
 */
function tokenizeSkillDescription(skill: CardSkill): StyledToken[] {
  const rawDesc = skill.description.trim();
  let fullText = rawDesc;

  if (skill.tag !== 'none') {
    const prefix = `${skill.tag}，`;
    const altPrefix = `${skill.tag}。`;
    const altColon = `${skill.tag}：`;
    if (
      !rawDesc.startsWith(prefix) &&
      !rawDesc.startsWith(altPrefix) &&
      !rawDesc.startsWith(altColon) &&
      !rawDesc.startsWith(skill.tag)
    ) {
      fullText = `${prefix}${rawDesc}`;
    }
  }

  const tokens: StyledToken[] = [];
  const regex =
    /(锁定技|限定技|觉醒技|主公技|转换技|使命技|持恒技|隐匿技|【[^】]+】|[♥♦]|[♠♣])/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(fullText)) !== null) {
    if (match.index > lastIdx) {
      const plain = fullText.slice(lastIdx, match.index);
      for (const ch of Array.from(plain)) {
        tokens.push({ text: ch, color: '#111110', bold: false });
      }
    }

    const segment = match[0];
    if (segment === '♥' || segment === '♦') {
      tokens.push({ text: segment, color: '#b91c1c', bold: true });
    } else if (segment === '♠' || segment === '♣') {
      tokens.push({ text: segment, color: '#0d0d0d', bold: true });
    } else if (segment.startsWith('【')) {
      for (const ch of Array.from(segment)) {
        tokens.push({ text: ch, color: '#111110', bold: true });
      }
    } else {
      for (const ch of Array.from(segment)) {
        tokens.push({ text: ch, color: '#7a1c14', bold: true });
      }
    }

    lastIdx = match.index + segment.length;
  }

  if (lastIdx < fullText.length) {
    const tail = fullText.slice(lastIdx);
    for (const ch of Array.from(tail)) {
      tokens.push({ text: ch, color: '#111110', bold: false });
    }
  }

  return tokens;
}

const NO_LINE_START_PUNCT = new Set([
  '，',
  '。',
  '、',
  '；',
  '：',
  '！',
  '？',
  '”',
  '’',
  '）',
  '】',
  '》',
  ',',
  '.',
  ';',
  ':',
  '!',
  '?',
  ')',
]);

function wrapRichTokensWithFirstLineIndent(
  ctx: CanvasRenderingContext2D,
  tokens: StyledToken[],
  fullWidth: number,
  firstLineIndent: number,
  fontSize: number,
  bodyFont: CardFontId
): WrappedLine[] {
  const lines: WrappedLine[] = [];
  let currentLine: StyledToken[] = [];
  let currentWidth = 0;
  let lineIndex = 0;

  const getLineLimit = (idx: number) =>
    idx === 0 ? Math.max(80, fullWidth - firstLineIndent) : fullWidth;

  const measureToken = (tok: StyledToken) => {
    ctx.font = resolveCanvasFont(bodyFont, fontSize, tok.bold);
    return ctx.measureText(tok.text).width;
  };

  for (const tok of tokens) {
    if (tok.text === '\n') {
      lines.push({ tokens: currentLine, indent: lineIndex === 0 ? firstLineIndent : 0 });
      currentLine = [];
      currentWidth = 0;
      lineIndex++;
      continue;
    }

    const w = measureToken(tok);
    const limit = getLineLimit(lineIndex);
    if (currentWidth + w > limit && currentLine.length > 0) {
      if (NO_LINE_START_PUNCT.has(tok.text)) {
        currentLine.push(tok);
        lines.push({ tokens: currentLine, indent: lineIndex === 0 ? firstLineIndent : 0 });
        currentLine = [];
        currentWidth = 0;
        lineIndex++;
        continue;
      } else {
        lines.push({ tokens: currentLine, indent: lineIndex === 0 ? firstLineIndent : 0 });
        currentLine = [tok];
        currentWidth = w;
        lineIndex++;
        continue;
      }
    }

    currentLine.push(tok);
    currentWidth += w;
  }

  if (currentLine.length > 0) {
    lines.push({ tokens: currentLine, indent: lineIndex === 0 ? firstLineIndent : 0 });
  }

  return lines.length > 0 ? lines : [{ tokens: [], indent: firstLineIndent }];
}

/**
 * Draws the authentic Double-Chevron Light Skill Plaque (双尖尾回纹浅色技能名牌)
 * matching Image 1's `奋励` and `平寇` plaques with razor-sharp traditional craft!
 */
function drawAuthenticSkillPlaque(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  theme: FactionTheme,
  plaqueFont: CardFontId
) {
  ctx.save();
  const outerTip = Math.min(24, h * 0.52);

  const traceChevron = (px: number, py: number, pw: number, ph: number, tip: number) => {
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + pw - tip, py);
    ctx.lineTo(px + pw, py + ph * 0.5);
    ctx.lineTo(px + pw - tip, py + ph);
    ctx.lineTo(px, py + ph);
    ctx.closePath();
  };

  // Subtle drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 1.5;
  ctx.shadowOffsetY = 2.5;
  traceChevron(x, y, w, h, outerTip);
  ctx.fillStyle = theme.plaqueOuterBorder;
  ctx.fill();
  ctx.restore();

  // Outer beveled faction frame
  traceChevron(x, y, w, h, outerTip);
  const outerGrad = ctx.createLinearGradient(x, y, x, y + h);
  outerGrad.addColorStop(0, theme.trimLight);
  outerGrad.addColorStop(0.5, theme.plaqueBorder);
  outerGrad.addColorStop(1, theme.plaqueOuterBorder);
  ctx.fillStyle = outerGrad;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#11170e';
  ctx.stroke();

  // Second nested chevron tip layer (gives the authentic `>>` double-pointed tip!)
  traceChevron(x + 3.5, y + 3.5, w - 12, h - 7, outerTip - 2);
  const innerGrad = ctx.createLinearGradient(x, y + 4, x, y + h - 4);
  innerGrad.addColorStop(0, theme.plaqueFillTop);
  innerGrad.addColorStop(0.55, '#fbfdf5');
  innerGrad.addColorStop(1, theme.plaqueFillBottom);
  ctx.fillStyle = innerGrad;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.plaqueBorder;
  ctx.stroke();

  // Subtle outer chevron tip highlight (`>`)
  ctx.beginPath();
  ctx.moveTo(x + w - outerTip - 2, y + 3.5);
  ctx.lineTo(x + w - 4, y + h * 0.5);
  ctx.lineTo(x + w - outerTip - 2, y + h - 3.5);
  ctx.strokeStyle = theme.plaqueFillTop;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Delicate Chinese key-fret (回纹) square hooks on left corners
  ctx.strokeStyle = theme.plaqueOuterBorder;
  ctx.lineWidth = 1.5;
  const hk = 7.5;
  // Top-left key-fret
  ctx.beginPath();
  ctx.moveTo(x + 5, y + 5 + hk);
  ctx.lineTo(x + 5 + hk, y + 5 + hk);
  ctx.lineTo(x + 5 + hk, y + 5);
  ctx.stroke();
  // Bottom-left key-fret
  ctx.beginPath();
  ctx.moveTo(x + 5, y + h - 5 - hk);
  ctx.lineTo(x + 5 + hk, y + h - 5 - hk);
  ctx.lineTo(x + 5 + hk, y + h - 5);
  ctx.stroke();

  // Bold dark ink skill title using selected plaqueFont
  const label = name.trim() || '技能';
  const displayLabel = label.length === 2 ? `${label[0]} ${label[1]}` : label;
  let fontSize = Math.min(27, h * 0.6);
  const maxTextW = w - outerTip - 32;
  ctx.font = resolveCanvasFont(plaqueFont, fontSize, true);
  while (ctx.measureText(displayLabel).width > maxTextW && fontSize > 14) {
    fontSize -= 1;
    ctx.font = resolveCanvasFont(plaqueFont, fontSize, true);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.plaqueText;
  ctx.fillText(displayLabel, x + (w - outerTip - 6) * 0.52, y + h * 0.52);

  ctx.restore();
}

/**
 * Main High-Resolution Card Front Renderer (840 × 1192 base coordinates)
 * Built directly from the real physical SanGuoSha card blueprint (Image 1)
 * with continuous stepped 3D architectural molding, embossed cloud brocade,
 * faction-matched jewel magatama, sculpted top-right cloud, and clean border bottom (zero Image 2 strip).
 */
export function renderGeneralCardToCanvas(
  canvas: HTMLCanvasElement,
  card: GeneralCardData,
  loadedImage: HTMLImageElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scaleX = canvas.width / CARD_BASE_WIDTH;
  const scaleY = canvas.height / CARD_BASE_HEIGHT;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scaleX, scaleY);

  const W = CARD_BASE_WIDTH;
  const H = CARD_BASE_HEIGHT;
  const theme = FACTION_THEMES[card.faction];
  const dualTheme = card.dualFaction ? FACTION_THEMES[card.dualFaction] : null;
  const isShenStyle = card.cardStyle === 'shen' || card.faction === 'shen';

  // =========================================================================
  // 1. PURE MATTE BLACK OUTER CARD MARGIN (38px all around, crisp card corners)
  // =========================================================================
  roundRectPath(ctx, 0, 0, W, H, 26);
  ctx.clip();

  ctx.fillStyle = '#040404';
  ctx.fillRect(0, 0, W, H);

  const fx = 38;
  const fy = 38;
  const fw = W - fx * 2; // 764
  const fh = H - fy * 2; // 1116

  // =========================================================================
  // 2. PAINTERLY ATMOSPHERIC FACTION BORDER BACKDROP (TOP + LEFT MARGINS)
  // =========================================================================
  drawAtmosphericFrameBackdrop(ctx, fx, fy, fw, fh, theme, dualTheme, isShenStyle);

  // Embossed traditional cloud-brocade tile for left pillar & right ornate rail
  const brocadeTile = getCloudBrocadeTile(
    theme.primaryDark,
    theme.primary,
    theme.primaryLight,
    theme.trimLight
  );
  const brocadePattern = ctx.createPattern(brocadeTile, 'repeat');

  // Right ornate cloud-brocade rail (x = 770..802)
  ctx.save();
  ctx.fillStyle = brocadePattern ?? theme.primaryDark;
  ctx.fillRect(770, fy, 32, fh);
  // Subtle dark outer vignette on far-right edge
  const rightShade = ctx.createLinearGradient(770, 0, 802, 0);
  rightShade.addColorStop(0, 'rgba(0,0,0,0.35)');
  rightShade.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  rightShade.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = rightShade;
  ctx.fillRect(770, fy, 32, fh);
  ctx.restore();

  // Deep contrast band behind top HP magatama so jewel beads pop like real printed cards
  const magBackdrop = ctx.createLinearGradient(0, fy, 0, 112);
  magBackdrop.addColorStop(0, 'rgba(4, 6, 4, 0.76)');
  magBackdrop.addColorStop(0.55, 'rgba(6, 10, 5, 0.52)');
  magBackdrop.addColorStop(1, 'rgba(4, 6, 4, 0.82)');
  ctx.fillStyle = magBackdrop;
  ctx.fillRect(188, fy, fw - 188, 76);

  // =========================================================================
  // 3. INNER PORTRAIT ILLUSTRATION WINDOW (L-NOTCHED AT TOP-LEFT LIKE REAL CARD!)
  // =========================================================================
  const ax = 156;
  const ay = 108;
  const aw = 614; // x = 156..770
  const ah = 1020; // y = 108..1128 (clean 26px ornate bottom border, ZERO footer text!)

  const tracePortraitWindow = () => {
    ctx.beginPath();
    ctx.moveTo(198, ay);
    ctx.lineTo(ax + aw, ay);
    ctx.lineTo(ax + aw, ay + ah);
    ctx.lineTo(ax, ay + ah);
    ctx.lineTo(ax, 162);
    ctx.lineTo(198, 162);
    ctx.closePath();
  };

  ctx.save();
  tracePortraitWindow();
  ctx.clip();

  // Painted fallback if no image is loaded
  const artFallback = ctx.createLinearGradient(ax, ay, ax + aw, ay + ah);
  artFallback.addColorStop(0, theme.primaryDark);
  artFallback.addColorStop(0.5, '#1e2226');
  artFallback.addColorStop(1, '#0f1114');
  ctx.fillStyle = artFallback;
  ctx.fillRect(ax, ay, aw, ah);

  if (loadedImage && loadedImage.complete && loadedImage.naturalWidth > 0) {
    const { x, y, scale, rotation, brightness, contrast } = card.imageTransform;
    const imgRatio = loadedImage.naturalWidth / loadedImage.naturalHeight;
    const boxRatio = aw / ah;

    let drawW: number;
    let drawH: number;
    if (imgRatio > boxRatio) {
      drawH = ah;
      drawW = ah * imgRatio;
    } else {
      drawW = aw;
      drawH = aw / imgRatio;
    }

    ctx.save();
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
    ctx.translate(ax + aw * 0.5 + x, ay + ah * 0.5 + y);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.drawImage(loadedImage, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  // Optional subtle vignette
  const vigAlpha = Math.max(0, Math.min(1, card.imageTransform.vignette / 100));
  if (vigAlpha > 0.01) {
    const vigGrad = ctx.createRadialGradient(
      ax + aw * 0.5,
      ay + ah * 0.44,
      aw * 0.36,
      ax + aw * 0.5,
      ay + ah * 0.5,
      ah * 0.72
    );
    vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vigGrad.addColorStop(1, `rgba(6, 6, 5, ${(vigAlpha * 0.55).toFixed(3)})`);
    ctx.fillStyle = vigGrad;
    ctx.fillRect(ax, ay, aw, ah);
  }

  // Subtle recessed inner drop shadow along top & left of portrait frame
  const topInsetShadow = ctx.createLinearGradient(0, ay, 0, ay + 18);
  topInsetShadow.addColorStop(0, 'rgba(0,0,0,0.48)');
  topInsetShadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topInsetShadow;
  ctx.fillRect(ax, ay, aw, 18);

  const leftInsetShadow = ctx.createLinearGradient(ax, 0, ax + 14, 0);
  leftInsetShadow.addColorStop(0, 'rgba(0,0,0,0.38)');
  leftInsetShadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftInsetShadow;
  ctx.fillRect(ax, ay, 14, ah);

  ctx.restore(); // End L-notched portrait clip

  // =========================================================================
  // 4. LEFT VERTICAL BROCADE NAMEPLATE PILLAR & UNIFIED 3D BEVELED FRAME
  // =========================================================================
  const trimLight = card.isLord || isShenStyle ? '#f7d983' : theme.trimLight;
  const trimMid = card.isLord || isShenStyle ? '#c79332' : theme.trimMid;
  const trimDark = card.isLord || isShenStyle ? '#5c3f0c' : theme.trimDark;

  const pillarLeft = 82;
  const pillarRight = 156;
  const pillarW = pillarRight - pillarLeft; // 74px
  const pillarInnerTop = 186;
  const pillarBottom = fy + fh; // 1154

  // Fill Left Vertical Pillar interior with embossed Chinese cloud-brocade relief
  ctx.save();
  ctx.beginPath();
  ctx.rect(pillarLeft, pillarInnerTop, pillarW, pillarBottom - pillarInnerTop);
  ctx.clip();

  ctx.fillStyle = brocadePattern ?? theme.primary;
  ctx.fillRect(pillarLeft, pillarInnerTop, pillarW, pillarBottom - pillarInnerTop);

  // Subtle cylindrical lacquer lighting across pillar
  const pilSheen = ctx.createLinearGradient(pillarLeft, 0, pillarRight, 0);
  pilSheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  pilSheen.addColorStop(0.28, 'rgba(255,255,255,0.03)');
  pilSheen.addColorStop(0.75, 'rgba(0,0,0,0.12)');
  pilSheen.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.fillStyle = pilSheen;
  ctx.fillRect(pillarLeft, pillarInnerTop, pillarW, pillarBottom - pillarInnerTop);
  ctx.restore();

  // Clean dark-toned embossed bottom frame strip (y = 1128..1154, ZERO text!)
  ctx.save();
  const botGrad = ctx.createLinearGradient(pillarRight, 1128, pillarRight, 1154);
  botGrad.addColorStop(0, theme.primary);
  botGrad.addColorStop(0.5, theme.primaryDark);
  botGrad.addColorStop(1, '#0b1009');
  ctx.fillStyle = botGrad;
  ctx.fillRect(pillarRight, 1128, 770 - pillarRight, 26);

  // Subtle inlaid double hairline along bottom rail
  ctx.strokeStyle = `${trimLight}88`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pillarRight + 4, 1136);
  ctx.lineTo(766, 1136);
  ctx.moveTo(pillarRight + 4, 1146);
  ctx.lineTo(766, 1146);
  ctx.stroke();
  ctx.restore();

  // UNIFIED CONTINUOUS 3D BEVELED ARCHITECTURAL MOLDING (matches Image 1's single stepped frame!)
  stroke3DBevelPath(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(pillarLeft, pillarBottom);
      ctx.lineTo(pillarLeft, 188);
      ctx.lineTo(pillarLeft + 16, 188);
      ctx.lineTo(pillarLeft + 16, 162);
      ctx.lineTo(198, 162);
      ctx.lineTo(198, ay);
      ctx.lineTo(770, ay);
      ctx.lineTo(770, 1128);
      ctx.lineTo(pillarRight, 1128);
    },
    10.5,
    6.5,
    2.4,
    trimLight,
    trimMid,
    trimDark
  );

  // Inner vertical divider rail separating pillar from portrait (x = 156, y = 162..1154)
  stroke3DBevelPath(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(pillarRight, 162);
      ctx.lineTo(pillarRight, pillarBottom);
    },
    9,
    5.5,
    2,
    trimLight,
    trimMid,
    trimDark
  );

  // Secondary parallel recessed inner key-fret rail along left pillar & top-left staircase
  stroke3DBevelPath(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(pillarLeft + 12, pillarBottom);
      ctx.lineTo(pillarLeft + 12, 198);
      ctx.lineTo(pillarLeft + 26, 198);
      ctx.lineTo(pillarLeft + 26, 174);
      ctx.lineTo(208, 174);
      ctx.lineTo(208, ay + 10);
      ctx.lineTo(762, ay + 10);
    },
    4.5,
    2.5,
    1.1,
    trimLight,
    trimMid,
    trimDark
  );

  // Extra style accents for Jie / Mou / Lord / Shen
  if (card.cardStyle === 'jie' || card.cardStyle === 'mou' || card.isLord || isShenStyle) {
    ctx.save();
    ctx.strokeStyle =
      card.isLord || isShenStyle ? 'rgba(255, 232, 152, 0.68)' : 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.4;
    tracePortraitWindow();
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================================
  // 5. SCULPTED 3D TOP-RIGHT AUSPICIOUS CLOUD ORNAMENT (右上角祥云浮雕)
  // =========================================================================
  drawSculptedTopRightCloud(ctx, fx + fw, fy, theme, card.isLord || isShenStyle);

  // =========================================================================
  // 6. LOWER NOTCHED SEMI-TRANSPARENT SKILL PANEL (内凹缺角半透明技能框)
  // =========================================================================
  const panelHeightPct = Math.max(22, Math.min(45, card.typography.skillPanelHeight));
  const panelH = Math.round(H * (panelHeightPct / 100));
  // Leave crisp ~24px peek of portrait below the skill box (authentic Image 1 detail!)
  const panelBottom = ay + ah - 24;
  const panelTop = panelBottom - panelH;
  const panelX = 166;
  const panelW = ax + aw - panelX - 14; // x = 166..756 (~590px wide)

  ctx.save();
  ctx.globalAlpha = Math.max(0.55, Math.min(0.96, card.typography.skillPanelOpacity));

  // Soft elevation shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  traceNotchedRect(ctx, panelX, panelTop, panelW, panelH, 14);
  ctx.fillStyle = '#e7e4d5';
  ctx.fill();
  ctx.restore();

  // Translucent warm stone-ivory parchment fill
  ctx.save();
  traceNotchedRect(ctx, panelX, panelTop, panelW, panelH, 14);
  ctx.clip();
  const paperTex = getParchmentTexture();
  const pattern = ctx.createPattern(paperTex, 'repeat');
  ctx.fillStyle = pattern ?? '#e7e4d5';
  ctx.fillRect(panelX, panelTop, panelW, panelH);

  // Gentle parchment edge shading
  const edgeShade = ctx.createRadialGradient(
    panelX + panelW * 0.5,
    panelTop + panelH * 0.5,
    panelW * 0.25,
    panelX + panelW * 0.5,
    panelTop + panelH * 0.5,
    panelW * 0.72
  );
  edgeShade.addColorStop(0, 'rgba(255, 255, 250, 0.12)');
  edgeShade.addColorStop(1, 'rgba(72, 68, 54, 0.16)');
  ctx.fillStyle = edgeShade;
  ctx.fillRect(panelX, panelTop, panelW, panelH);
  ctx.restore();

  ctx.restore(); // Restore full opacity for crisp border, plaques, and text

  // Delicate architectural notched double hairline border (matches Image 1!)
  ctx.save();
  traceNotchedRect(ctx, panelX, panelTop, panelW, panelH, 14);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(22, 26, 18, 0.86)';
  ctx.stroke();

  traceNotchedRect(ctx, panelX + 2.8, panelTop + 2.8, panelW - 5.6, panelH - 5.6, 12.5);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = theme.parchmentBorder;
  ctx.stroke();
  ctx.restore();

  // =========================================================================
  // 7. SKILL TEXT & DOUBLE-CHEVRON LIGHT SKILL PLAQUES (奋励 / 平寇 样式)
  // =========================================================================
  const hasQuote = card.quote.trim().length > 0;
  const quoteReserve = hasQuote ? 34 : 12;
  const innerPadTop = 16;
  const availableSkillH = Math.max(76, panelH - innerPadTop - quoteReserve);

  const plaqueX = 64;
  const plaqueW = 148; // tip reaches x = 212
  const horizAlign = card.typography.skillHorizontalAlign ?? 'indent';
  const vertAlign = card.typography.skillVerticalAlign ?? 'top';
  const plaqueGap = card.typography.skillPlaqueGap ?? 10;
  const plaqueOffsetY = card.typography.skillPlaqueOffsetY ?? 0;

  const panelInnerLeft = panelX + 26; // x = 192
  const plaqueRightEdge = plaqueX + plaqueW; // x = 212
  const textBaseX =
    horizAlign === 'flush'
      ? Math.max(panelInnerLeft, plaqueRightEdge + plaqueGap)
      : panelInnerLeft;
  const firstLineIndent =
    horizAlign === 'indent'
      ? Math.max(0, plaqueRightEdge + plaqueGap - textBaseX)
      : 0;
  const textFullW = Math.max(180, panelX + panelW - textBaseX - 18);

  let fontSize = card.typography.skillFontSize;
  const minFontSize = 14;
  let measuredBlocks: MeasuredSkillBlock[] = [];
  let lineHeight = fontSize * 1.3;
  let skillGap = 12;

  const bodyFont = card.typography.bodyFont ?? 'sans';
  const plaqueFont = card.typography.plaqueFont ?? 'serif';
  const titleFont = card.typography.titleFont ?? 'brush';

  const measureLayout = (fs: number) => {
    const lh = fs * 1.3;
    const gap = Math.max(7, Math.min(15, fs * 0.56));
    const plaqueH = Math.max(40, Math.min(47, fs * 1.85));
    const stackedGap = Math.max(2, Math.min(20, plaqueGap * 0.6));
    const blocks: MeasuredSkillBlock[] = card.skills.map((skill) => {
      const tokens = tokenizeSkillDescription(skill);
      const lines = wrapRichTokensWithFirstLineIndent(
        ctx,
        tokens,
        textFullW,
        firstLineIndent,
        fs,
        bodyFont
      );
      const textH = lines.length * lh;
      const h =
        horizAlign === 'stacked'
          ? plaqueH + stackedGap + textH
          : Math.max(plaqueH, textH);
      return { skill, lines, height: h };
    });
    const totalH =
      blocks.reduce((acc, b) => acc + b.height, 0) +
      Math.max(0, blocks.length - 1) * gap;
    return { blocks, totalH, lh, gap };
  };

  if (card.typography.autoFitText) {
    let attempt = Math.max(fontSize, 14.5);
    let result = measureLayout(attempt);
    while (result.totalH > availableSkillH && attempt > minFontSize) {
      attempt -= 0.5;
      result = measureLayout(attempt);
    }
    fontSize = attempt;
    measuredBlocks = result.blocks;
    lineHeight = result.lh;
    skillGap = result.gap;
  } else {
    const result = measureLayout(fontSize);
    measuredBlocks = result.blocks;
    lineHeight = result.lh;
    skillGap = result.gap;
  }

  const totalSkillsH =
    measuredBlocks.reduce((acc, b) => acc + b.height, 0) +
    Math.max(0, measuredBlocks.length - 1) * skillGap;
  const verticalSlack = Math.max(0, availableSkillH - totalSkillsH);
  let cursorY = panelTop + innerPadTop + Math.min(verticalSlack * 0.25, 16);

  measuredBlocks.forEach((block) => {
    const plaqueH = Math.max(40, Math.min(47, fontSize * 1.85));
    const textBlockH = block.lines.length * lineHeight;
    const stackedGap = Math.max(2, Math.min(20, plaqueGap * 0.6));

    let plaqueY: number;
    let textStartY: number;

    if (horizAlign === 'stacked') {
      plaqueY = cursorY + plaqueOffsetY;
      textStartY = cursorY + plaqueH + stackedGap;
    } else if (vertAlign === 'middle') {
      const centerY = cursorY + block.height * 0.5;
      plaqueY = centerY - plaqueH * 0.5 + plaqueOffsetY;
      textStartY = centerY - textBlockH * 0.5;
    } else {
      plaqueY = cursorY - 5 + plaqueOffsetY;
      textStartY = cursorY + 1;
    }

    drawAuthenticSkillPlaque(
      ctx,
      plaqueX,
      plaqueY,
      plaqueW,
      plaqueH,
      block.skill.name,
      theme,
      plaqueFont
    );

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    block.lines.forEach((line, lineIdx) => {
      let tx = textBaseX + line.indent;
      const ty = textStartY + lineIdx * lineHeight;
      for (const tok of line.tokens) {
        ctx.font = resolveCanvasFont(bodyFont, fontSize, tok.bold);
        ctx.fillStyle = tok.color;
        ctx.fillText(tok.text, tx, ty);
        tx += ctx.measureText(tok.text).width;
      }
    });
    ctx.restore();

    cursorY += block.height + skillGap;
  });

  if (hasQuote) {
    ctx.save();
    ctx.font = 'italic 500 16px "Noto Serif SC", serif';
    ctx.fillStyle = '#474236';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.quote.trim(), panelX + panelW - 18, panelBottom - 16, panelW - 36);
    ctx.restore();
  }

  // =========================================================================
  // 8. TOP-LEFT BRUSH CALLIGRAPHY FACTION CHARACTER & SLEEK JEWEL MAGATAMA
  // =========================================================================
  drawTopLeftFactionCalligraphy(
    ctx,
    114,
    98,
    theme,
    dualTheme,
    card.isLord || isShenStyle
  );

  // Sleek compact Magatama directly on top dark-painted band (matching Image 1!)
  const clampedMaxHp = Math.max(1, Math.min(10, card.maxHp));
  const clampedHp = Math.max(0, Math.min(clampedMaxHp, card.hp));
  const fullSlotCount = Math.ceil(clampedMaxHp);
  const compactNumericMode = fullSlotCount > 7;
  const useGoldMagatama = isShenStyle || card.isLord;

  const magCenterY = 72;
  let nextSlotX = 242;

  if (compactNumericMode) {
    drawAuthenticMagatama(
      ctx,
      nextSlotX,
      magCenterY,
      40,
      clampedHp > 0 ? 'full' : 'empty',
      theme,
      useGoldMagatama
    );
    ctx.save();
    ctx.font = '700 28px "JetBrains Mono", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#090b08';
    const hpText =
      clampedHp === clampedMaxHp ? `×${clampedMaxHp}` : `${clampedHp}/${clampedMaxHp}`;
    ctx.strokeText(hpText, nextSlotX + 26, magCenterY + 1);
    ctx.fillStyle = useGoldMagatama ? '#ffefab' : '#f7fce8';
    ctx.fillText(hpText, nextSlotX + 26, magCenterY + 1);
    ctx.restore();
    nextSlotX += 132;
  } else {
    const stepX = fullSlotCount >= 6 ? 41 : 46;
    const magSize = fullSlotCount >= 6 ? 35 : 39;
    for (let i = 0; i < fullSlotCount; i++) {
      const slotEnd = i + 1;
      let state: 'full' | 'half' | 'empty' = 'empty';
      if (clampedHp >= slotEnd) {
        state = 'full';
      } else if (clampedHp >= i + 0.5) {
        state = 'half';
      }
      drawAuthenticMagatama(ctx, nextSlotX, magCenterY, magSize, state, theme, useGoldMagatama);
      nextSlotX += stepX;
    }
  }

  if (card.armor > 0) {
    drawArmorShield(ctx, nextSlotX + 6, magCenterY, 38, card.armor);
  }

  // =========================================================================
  // 9. LEFT PILLAR: OPTIONAL PREFIX, SLENDER GOLDEN EPITHET, BOLD WHITE NAME
  // =========================================================================
  const colCenterX = (pillarLeft + pillarRight) * 0.5; // x = 119
  let verticalY = 206;
  const colBottomLimit = panelTop - 16;

  // Optional Prefix Stamp (界 / 谋 / 神 / SP)
  const prefixText = card.prefixBadge.trim();
  if (prefixText.length > 0) {
    const stampSize = 34;
    const sx = colCenterX - stampSize * 0.5;
    const sy = verticalY;
    const isGoldStamp =
      prefixText === '神' || prefixText === '谋' || prefixText.toUpperCase() === 'SP';

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    roundRectPath(ctx, sx, sy, stampSize, stampSize, 5);
    ctx.fillStyle = isGoldStamp ? '#241b0b' : '#a82218';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = isGoldStamp ? '#f2cc6e' : '#f7dec0';
    ctx.stroke();

    ctx.font =
      prefixText.length > 1
        ? '700 15px "Noto Serif SC", serif'
        : '700 22px "ZCOOL XiaoWei", "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isGoldStamp ? '#ffe99e' : '#fff6e8';
    ctx.fillText(prefixText.slice(0, 2), colCenterX, sy + stampSize * 0.53);
    ctx.restore();

    verticalY += stampSize + 16;
  }

  const titleChars = Array.from(card.title.trim());
  const nameChars = Array.from(card.name.trim() || '无名');

  const availableColH = Math.max(230, colBottomLimit - verticalY);
  const titleCount = titleChars.length;
  const nameCount = nameChars.length;

  // Authentic Image 1 proportions: tall slender golden epithet, generous gap, heroic white brush name
  let titleFontSize = titleCount > 5 ? 32 : 42;
  let titleStep = titleFontSize * 1.12;
  let nameFontSize =
    nameCount <= 2 ? 108 : nameCount === 3 ? 86 : nameCount === 4 ? 68 : 56;
  let nameStep = nameFontSize * 1.04;
  const gapBetween = titleCount > 0 ? 44 : 0;

  let neededH = titleCount * titleStep + gapBetween + nameCount * nameStep;
  if (neededH > availableColH) {
    const ratio = availableColH / neededH;
    titleFontSize = Math.max(20, titleFontSize * ratio);
    titleStep = titleFontSize * 1.08;
    nameFontSize = Math.max(44, nameFontSize * ratio);
    nameStep = nameFontSize * 1.02;
    neededH = titleCount * titleStep + gapBetween + nameCount * nameStep;
  }

  const extraSpace = Math.max(0, availableColH - neededH);
  let textCursorY = verticalY + extraSpace * 0.3;

  // Golden Slender Traditional Epithet using selected titleFont
  if (titleCount > 0) {
    drawVerticalCalligraphy(
      ctx,
      card.title.trim(),
      colCenterX,
      textCursorY + titleFontSize * 0.45,
      titleFontSize,
      titleStep,
      resolveCanvasFont(titleFont, titleFontSize, false),
      '#fff799',
      '#ffd840',
      '#d99311',
      4.8,
      '#0b0d08',
      0.86
    );
    textCursorY += titleCount * titleStep + gapBetween;
  }

  // Heroic Pure-White Black-Outlined General Name using selected nameFont
  const nameFontCss = resolveCanvasFont(card.typography.nameFont, nameFontSize, true);

  drawVerticalCalligraphy(
    ctx,
    card.name.trim() || '无名',
    colCenterX,
    textCursorY + nameFontSize * 0.46,
    nameFontSize,
    nameStep,
    nameFontCss,
    '#ffffff',
    '#f7f7f2',
    '#dfe3d8',
    8.5,
    '#080a07',
    1
  );

  // Crisp inner card cut hairline inside black print margin
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(fx, fy, fw, fh);

  ctx.restore();
}

/**
 * Renders an authentic SanGuoSha Card Back (三国杀 经典卡背)
 */
export function renderCardBackToCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scaleX = canvas.width / CARD_BASE_WIDTH;
  const scaleY = canvas.height / CARD_BASE_HEIGHT;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scaleX, scaleY);

  const W = CARD_BASE_WIDTH;
  const H = CARD_BASE_HEIGHT;

  roundRectPath(ctx, 0, 0, W, H, 26);
  ctx.clip();

  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, W, H);

  const pad = 36;
  roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 14);
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, H * 0.65);
  bg.addColorStop(0, '#3a2216');
  bg.addColorStop(0.55, '#1f120c');
  bg.addColorStop(1, '#100a07');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = '#c89c45';
  ctx.stroke();

  roundRectPath(ctx, pad + 14, pad + 14, W - (pad + 14) * 2, H - (pad + 14) * 2, 8);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(232, 195, 114, 0.55)';
  ctx.stroke();

  ctx.save();
  roundRectPath(ctx, pad + 18, pad + 18, W - (pad + 18) * 2, H - (pad + 18) * 2, 6);
  ctx.clip();
  ctx.strokeStyle = 'rgba(208, 166, 86, 0.08)';
  ctx.lineWidth = 1.2;
  const step = 48;
  for (let x = -H; x < W + H; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + H, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + H, 0);
    ctx.stroke();
  }
  ctx.restore();

  const cx = W * 0.5;
  const cy = H * 0.5;

  [230, 196, 168].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = idx === 1 ? 3 : 1.5;
    ctx.strokeStyle =
      idx === 1 ? 'rgba(228, 188, 103, 0.62)' : 'rgba(228, 188, 103, 0.28)';
    ctx.stroke();
  });

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168);
    ctx.lineTo(cx + Math.cos(a) * 230, cy + Math.sin(a) * 230);
    ctx.strokeStyle = 'rgba(228, 188, 103, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(cx, cy, 152, 0, Math.PI * 2);
  const medGrad = ctx.createRadialGradient(cx - 25, cy - 35, 10, cx, cy, 155);
  medGrad.addColorStop(0, '#5a1b14');
  medGrad.addColorStop(0.7, '#2a0b08');
  medGrad.addColorStop(1, '#140605');
  ctx.fillStyle = medGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#e5be6a';
  ctx.stroke();
  ctx.restore();

  drawVerticalCalligraphy(
    ctx,
    '七班杀',
    cx,
    cy - 84,
    82,
    86,
    '400 82px "Ma Shan Zheng", "Noto Serif SC", serif',
    '#fff5cc',
    '#f0cf78',
    '#c69032',
    8,
    'rgba(10, 5, 3, 0.92)'
  );

  ctx.restore();
}
