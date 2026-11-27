import {
  CARD_FRAME_STYLES,
  FACTION_THEMES,
  FONT_OPTIONS,
  IDENTITY_META,
} from '../data/presets';
import type { GeneralCardData } from '../types/card';
import {
  CARD_BASE_HEIGHT,
  CARD_BASE_WIDTH,
  renderGeneralCardToCanvas,
} from './cardCanvasRenderer';
import {
  INGAME_PORTRAIT_HEIGHT,
  INGAME_PORTRAIT_WIDTH,
  renderInGamePortraitToCanvas,
} from './inGameCanvasRenderer';

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

export function loadCardImage(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const existing = imageCache.get(url);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(url);
      resolve(null);
    };
    img.src = url;
  });

  imageCache.set(url, promise);
  return promise;
}

function getSafeBaseFilename(card: GeneralCardData): string {
  const safeName = (card.name.trim() || '自定义武将').replace(/[\\/:*?"<>|]/g, '_');
  const prefix = card.prefixBadge ? `${card.prefixBadge}·` : '';
  return `三国杀_${prefix}${safeName}`;
}

export async function exportCardAsPng(
  card: GeneralCardData,
  resolutionScale: 1 | 2 | 3 = 2
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const img = await loadCardImage(card.imageUrl);
  const exportCanvas = document.createElement('canvas');
  const factor = resolutionScale === 1 ? 0.5 : resolutionScale === 2 ? 1 : 1.5;
  exportCanvas.width = Math.round(CARD_BASE_WIDTH * factor);
  exportCanvas.height = Math.round(CARD_BASE_HEIGHT * factor);

  renderGeneralCardToCanvas(exportCanvas, card, img);

  const filename = `${getSafeBaseFilename(card)}_实卡_${exportCanvas.width}x${exportCanvas.height}.png`;
  const dataUrl = exportCanvas.toDataURL('image/png', 1.0);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportInGamePortraitAsPng(
  card: GeneralCardData,
  resolutionScale: 1 | 2 | 3 = 2
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const playerImg = await loadCardImage(card.imageUrl);
  const exportCanvas = document.createElement('canvas');
  const factor = resolutionScale === 1 ? 0.5 : resolutionScale === 2 ? 1 : 1.5;
  exportCanvas.width = Math.round(INGAME_PORTRAIT_WIDTH * factor);
  exportCanvas.height = Math.round(INGAME_PORTRAIT_HEIGHT * factor);

  renderInGamePortraitToCanvas(exportCanvas, card, playerImg);

  const filename = `${getSafeBaseFilename(card)}_局内武将_${exportCanvas.width}x${exportCanvas.height}.png`;
  const dataUrl = exportCanvas.toDataURL('image/png', 1.0);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Formats a clean, complete plain-text dossier of the general's basic profile,
 * skills, quote, bio, and font settings.
 */
export function formatGeneralTextProfile(card: GeneralCardData): string {
  const theme = FACTION_THEMES[card.faction];
  const dual = card.dualFaction ? ` / ${FACTION_THEMES[card.dualFaction].fullName}` : '';
  const styleLabel =
    CARD_FRAME_STYLES.find((s) => s.id === card.cardStyle)?.label ?? '经典实卡';
  const identityLabel =
    card.inGameIdentity === 'none'
      ? '不显示'
      : IDENTITY_META[card.inGameIdentity ?? 'loyalist'].label;

  const nameLine = `${card.prefixBadge ? `${card.prefixBadge}·` : ''}${card.name || '未命名武将'}`;
  const hpLine =
    card.hp === card.maxHp ? `${card.maxHp} 体力` : `${card.hp} / ${card.maxHp} 体力`;

  const lines: string[] = [
    `========================================`,
    `【三国杀 DIY 武将档案】${nameLine}`,
    `========================================`,
    `武将称号：${card.title || '无'}`,
    `所属势力：${theme.fullName}${dual}${card.isLord ? '（主公）' : ''}`,
    `体力数值：${hpLine}${card.armor > 0 ? ` · 初始护甲 ${card.armor}` : ''}`,
    `卡框版本：${styleLabel} | 局内默认身份：${identityLabel}`,
    ``,
    `【武将技能】`,
  ];

  if (card.skills.length === 0) {
    lines.push(`（暂无技能）`);
  } else {
    card.skills.forEach((sk, idx) => {
      const tagStr = sk.tag !== 'none' ? `（${sk.tag}）` : '';
      lines.push(`${idx + 1}. 【${sk.name || '未命名技能'}】${tagStr}`);
      lines.push(`   ${sk.description.trim() || '暂无描述'}`);
    });
  }

  lines.push(``);
  lines.push(`【武将介绍】`);
  lines.push(card.bio.trim() || '暂无人物背景介绍。');

  if (card.quote.trim()) {
    lines.push(``);
    lines.push(`【经典台词】`);
    lines.push(card.quote.trim());
  }

  lines.push(``);
  lines.push(`【字体设定】`);
  lines.push(`- 武将姓名体：${FONT_OPTIONS[card.typography.nameFont]?.label ?? '马善政行楷'}`);
  lines.push(`- 称号势力体：${FONT_OPTIONS[card.typography.titleFont]?.label ?? '马善政行楷'}`);
  lines.push(`- 技能名牌体：${FONT_OPTIONS[card.typography.plaqueFont]?.label ?? '思源古籍宋'}`);
  lines.push(`- 技能正文体：${FONT_OPTIONS[card.typography.bodyFont]?.label ?? '思源锐利黑'}`);

  return lines.join('\n');
}

/**
 * Formats a clean Markdown document for wikis, forums, or printable rulebooks.
 */
export function formatGeneralMarkdownProfile(card: GeneralCardData): string {
  const theme = FACTION_THEMES[card.faction];
  const dual = card.dualFaction ? ` / ${FACTION_THEMES[card.dualFaction].fullName}` : '';
  const nameLine = `${card.prefixBadge ? `${card.prefixBadge}·` : ''}${card.name || '未命名武将'}`;
  const hpLine =
    card.hp === card.maxHp ? `${card.maxHp}` : `${card.hp}/${card.maxHp}`;

  const md: string[] = [
    `# ${nameLine}${card.title ? ` —— ${card.title}` : ''}`,
    ``,
    `| 项目 | 设定 |`,
    `| :--- | :--- |`,
    `| **所属势力** | ${theme.fullName}${dual}${card.isLord ? '（主公）' : ''} |`,
    `| **体力 / 护甲** | ${hpLine} 体力${card.armor > 0 ? ` + ${card.armor} 护甲` : ''} |`,
    `| **局内身份** | ${IDENTITY_META[card.inGameIdentity ?? 'loyalist'].label} |`,
    `| **字体配置** | 姓名：${FONT_OPTIONS[card.typography.nameFont]?.label} · 称号：${FONT_OPTIONS[card.typography.titleFont]?.label} · 名牌：${FONT_OPTIONS[card.typography.plaqueFont]?.label} · 正文：${FONT_OPTIONS[card.typography.bodyFont]?.label} |`,
    ``,
    `## 技能描述`,
    ``,
  ];

  if (card.skills.length === 0) {
    md.push(`*暂无技能*`);
  } else {
    card.skills.forEach((sk) => {
      const tagBadge = sk.tag !== 'none' ? ` *(${sk.tag})*` : '';
      md.push(`### 【${sk.name || '未命名技能'}】${tagBadge}`);
      md.push(`${sk.description.trim() || '暂无描述'}`);
      md.push(``);
    });
  }

  md.push(`## 人物介绍`);
  md.push(``);
  md.push(card.bio.trim() || '暂无人物背景介绍。');

  if (card.quote.trim()) {
    md.push(``);
    md.push(`> ${card.quote.trim()}`);
  }

  return md.join('\n');
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportGeneralTxt(card: GeneralCardData): void {
  const txt = formatGeneralTextProfile(card);
  downloadTextFile(txt, `${getSafeBaseFilename(card)}_技能与人物档案.txt`);
}

export function exportGeneralMarkdown(card: GeneralCardData): void {
  const md = formatGeneralMarkdownProfile(card);
  downloadTextFile(
    md,
    `${getSafeBaseFilename(card)}_技能与人物档案.md`,
    'text/markdown;charset=utf-8'
  );
}

export function exportGeneralJson(card: GeneralCardData): void {
  downloadTextFile(
    JSON.stringify(card, null, 2),
    `${getSafeBaseFilename(card)}_配置配方.json`,
    'application/json;charset=utf-8'
  );
}
