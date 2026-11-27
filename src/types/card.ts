export type FactionId = 'wei' | 'shu' | 'wu' | 'qun' | 'shen' | 'jin';

export type CardFrameStyle = 'classic' | 'jie' | 'mou' | 'shen' | 'guozhan';

export type InGameIdentity = 'none' | 'lord' | 'loyalist' | 'rebel' | 'renegade';

export type SkillTagType =
  | 'none'
  | '锁定技'
  | '限定技'
  | '觉醒技'
  | '主公技'
  | '转换技'
  | '使命技'
  | '持恒技'
  | '隐匿技';

export type CardFontId =
  | 'brush'
  | 'zhimang'
  | 'longcang'
  | 'xiaowei'
  | 'serif'
  | 'sans'
  | 'huangyou';

export interface FontOption {
  id: CardFontId;
  label: string;
  sample: string;
  styleNote: string;
  cssFamily: string;
  defaultWeight: number;
  boldWeight: number;
}

export interface CardSkill {
  id: string;
  name: string;
  tag: SkillTagType;
  description: string;
}

export interface ImageTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  brightness: number;
  contrast: number;
  vignette: number;
}

export type SkillHorizontalAlign = 'indent' | 'flush' | 'stacked';

export type SkillVerticalAlign = 'top' | 'middle';

export interface CardTypography {
  nameFont: CardFontId;
  titleFont: CardFontId;
  plaqueFont: CardFontId;
  bodyFont: CardFontId;
  autoFitText: boolean;
  skillFontSize: number;
  skillPanelOpacity: number;
  skillPanelHeight: number;
  skillHorizontalAlign: SkillHorizontalAlign;
  skillVerticalAlign: SkillVerticalAlign;
  skillPlaqueGap: number;
  skillPlaqueOffsetY: number;
}

export interface GeneralCardData {
  id: string;
  name: string;
  title: string;
  faction: FactionId;
  dualFaction: FactionId | '';
  cardStyle: CardFrameStyle;
  isLord: boolean;
  hp: number;
  maxHp: number;
  armor: number;
  prefixBadge: string;
  skills: CardSkill[];
  quote: string;
  bio: string;
  inGameIdentity: InGameIdentity;
  illustrator: string;
  copyright: string;
  cardNumber: string;
  expansionSeal: string;
  imageUrl: string;
  imageTransform: ImageTransform;
  inGameImageTransform: ImageTransform;
  typography: CardTypography;
  updatedAt: number;
}

export interface FactionTheme {
  id: FactionId;
  label: string;
  fullName: string;
  codePrefix: string;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  frameHighlight: string;
  cloudLight: string;
  cloudMid: string;
  trimLight: string;
  trimMid: string;
  trimDark: string;
  sealTint: string;
  plaqueFillTop: string;
  plaqueFillBottom: string;
  plaqueBorder: string;
  plaqueOuterBorder: string;
  plaqueText: string;
  jadeLight: string;
  jadeMid: string;
  jadeDark: string;
  parchmentBorder: string;
  swatch: string;
}

export interface ArtworkPreset {
  id: string;
  label: string;
  subtitle: string;
  url: string;
  defaultFaction: FactionId;
}
