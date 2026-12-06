import { webLightTheme } from '@fluentui/react-components';
import { isLocale, phrase, type Locale } from './i18n';
import { getItem, setItem } from './store';
import appIconUrl from './assets/app-icon.png';

declare global {
  interface Window {
    mosqueDesktop?: {
      platform: string;
      supportMode?: boolean;
      isSupportMode?: () => Promise<boolean>;
      getVersion?: () => Promise<string>;
      checkUpdate?: () => Promise<{
        available: boolean;
        current?: string;
        version?: string;
        downloadUrl?: string;
        fileName?: string;
      }>;
      openExternal?: (url: string) => Promise<boolean>;
      loadStore?: () => Promise<Record<string, string>>;
      saveStore?: (data: Record<string, string>) => Promise<boolean>;
      storePath?: () => Promise<string>;
      saveBackupFile?: (name: string, json: string) => Promise<string>;
      setChrome?: (payload: { titleBar: string; symbol: string; icon: string }) => void;
      saveRecoveryNote?: (text: string) => Promise<string>;
      clearRecoveryNote?: () => Promise<boolean>;
      recoveryFileStatus?: () => Promise<boolean>;
    };
  }
}

export type Accent = { id: string; name: string; accent: string; hover: string; pressed: string; soft: string; ink: string; banner: string };
export type FontChoice = { id: string; name: string; detail: string; body: string; display: string };
export type Settings = {
  accent: string;
  font: string;
  currency: string;
  mosqueName: string;
  motion: boolean;
  border: string;
  sidebar: string;
  titlebar: string;
  logo: string;
  icon: string;
  locale: Locale;
};

export const ACCENTS: Accent[] = [
  { id: 'grove', name: 'Grove', accent: '#1b7a54', hover: '#166846', pressed: '#115538', soft: '#e7f5ee', ink: '#146445', banner: 'linear-gradient(115deg,#0d2f29 0%,#145744 48%,#1e7a5c 100%)' },
  { id: 'sea', name: 'Sea', accent: '#0f6e8c', hover: '#0c5a73', pressed: '#09485d', soft: '#e5f4f8', ink: '#0c5a73', banner: 'linear-gradient(115deg,#0c2c38 0%,#0f556c 48%,#1a7f9c 100%)' },
  { id: 'royal', name: 'Royal', accent: '#3c4d9e', hover: '#313f84', pressed: '#263268', soft: '#eceef8', ink: '#313f84', banner: 'linear-gradient(115deg,#1b2144 0%,#303c78 48%,#4a5cb0 100%)' },
  { id: 'amber', name: 'Amber', accent: '#8a5a12', hover: '#724a0e', pressed: '#5c3c0b', soft: '#fbf3e6', ink: '#724a0e', banner: 'linear-gradient(115deg,#3a2810 0%,#6e4812 48%,#a56d1c 100%)' },
  { id: 'plum', name: 'Plum', accent: '#7b3d6e', hover: '#66325b', pressed: '#512849', soft: '#f8eef5', ink: '#66325b', banner: 'linear-gradient(115deg,#321428 0%,#5c2d52 48%,#8a4a7c 100%)' },
  { id: 'clay', name: 'Clay', accent: '#a14b3a', hover: '#863e30', pressed: '#6c3226', soft: '#fbeeea', ink: '#863e30', banner: 'linear-gradient(115deg,#3d1c16 0%,#7a3b2e 48%,#b35a45 100%)' }
];

export const FONTS: FontChoice[] = [
  { id: 'classic', name: 'Classic', detail: 'Fraunces and DM Sans', body: "'DM Sans', Inter, system-ui, sans-serif", display: "Fraunces, 'Times New Roman', serif" },
  { id: 'modern', name: 'Modern', detail: 'Outfit throughout', body: "'Outfit', system-ui, sans-serif", display: "'Outfit', system-ui, sans-serif" },
  { id: 'editorial', name: 'Editorial', detail: 'Baskerville and Source Sans', body: "'Source Sans 3', system-ui, sans-serif", display: "'Libre Baskerville', Georgia, serif" },
  { id: 'rounded', name: 'Rounded', detail: 'Nunito Sans throughout', body: "'Nunito Sans', system-ui, sans-serif", display: "'Nunito Sans', system-ui, sans-serif" }
];

export const CURRENCIES = [
  { code: 'EUR', label: 'Euro (EUR)' },
  { code: 'USD', label: 'US dollar (USD)' },
  { code: 'GBP', label: 'Pound sterling (GBP)' },
  { code: 'SAR', label: 'Saudi riyal (SAR)' },
  { code: 'AED', label: 'UAE dirham (AED)' },
  { code: 'TRY', label: 'Turkish lira (TRY)' }
];

export const DEFAULT_SETTINGS: Settings = {
  accent: 'grove',
  font: 'classic',
  currency: 'EUR',
  mosqueName: 'Al Noor Mosque',
  motion: true,
  border: '#d7e2db',
  sidebar: '#ffffff',
  titlebar: '#f4f7f5',
  logo: '',
  icon: '',
  locale: 'en'
};

const KEY = 'mosque-accountant-settings';
let active = DEFAULT_SETTINGS;

export function isHexColor(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

export function accentOf(settings: Settings) {
  const preset = ACCENTS.find(item => item.id === settings.accent);
  if (preset) return preset;
  if (isHexColor(settings.accent)) return accentFromHex(settings.accent);
  return ACCENTS[0];
}

export function hexToHsv(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

export function hsvToHex(h: number, s: number, v: number) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const sector = Math.floor(h / 60) % 6;
  const rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][sector];
  return rgbToHex((rgb[0] + m) * 255, (rgb[1] + m) * 255, (rgb[2] + m) * 255);
}

export function fontOf(settings: Settings) {
  return FONTS.find(item => item.id === settings.font) ?? FONTS[0];
}

export function loadSettings(): Settings {
  try {
    const stored = getItem(KEY);
    if (!stored) return DEFAULT_SETTINGS;
    const loaded = normalize({ ...DEFAULT_SETTINGS, ...JSON.parse(stored) });
    if (!loaded.mosqueName.trim()) loaded.mosqueName = DEFAULT_SETTINGS.mosqueName;
    return loaded;
  } catch { return DEFAULT_SETTINGS; }
}

export function readableInk(hex: string) {
  return luminance(isHexColor(hex) ? hex : '#ffffff') > 0.62 ? '#1c2430' : '#ffffff';
}

export function normalize(value: Settings): Settings {
  return {
    accent: ACCENTS.some(item => item.id === value.accent) || isHexColor(value.accent) ? value.accent.toLowerCase() : DEFAULT_SETTINGS.accent,
    font: FONTS.some(item => item.id === value.font) ? value.font : DEFAULT_SETTINGS.font,
    currency: CURRENCIES.some(item => item.code === value.currency) ? value.currency : DEFAULT_SETTINGS.currency,
    mosqueName: typeof value.mosqueName === 'string' ? value.mosqueName.slice(0, 48) : DEFAULT_SETTINGS.mosqueName,
    motion: value.motion !== false,
    border: isHexColor(value.border) ? value.border.toLowerCase() : DEFAULT_SETTINGS.border,
    sidebar: isHexColor(value.sidebar) ? value.sidebar.toLowerCase() : DEFAULT_SETTINGS.sidebar,
    titlebar: isHexColor(value.titlebar) ? value.titlebar.toLowerCase() : DEFAULT_SETTINGS.titlebar,
    logo: imageValue(value.logo),
    icon: imageValue(value.icon),
    locale: isLocale(value.locale) ? value.locale : DEFAULT_SETTINGS.locale
  };
}

export function rememberSettings(settings: Settings) {
  active = settings;
  try { setItem(KEY, JSON.stringify(settings)); } catch { /* appearance still applies for this session */ }
  const root = document.documentElement;
  const accent = accentOf(settings);
  const font = fontOf(settings);
  const arabic = settings.locale === 'ar' ? "'Noto Naskh Arabic', " : '';
  root.lang = settings.locale === 'so' ? 'so' : settings.locale;
  root.dir = settings.locale === 'ar' ? 'rtl' : 'ltr';
  document.title = phrase(settings.locale, 'app.title');
  root.style.setProperty('--accent', accent.accent);
  root.style.setProperty('--accent-ink', accent.ink);
  root.style.setProperty('--accent-soft', accent.soft);
  root.style.setProperty('--accent-banner', accent.banner);
  root.style.setProperty('--font-body', `${arabic}${font.body}`);
  root.style.setProperty('--font-display', `${arabic}${font.display}`);
  root.style.setProperty('--border', settings.border);
  root.style.setProperty('--sidebar', settings.sidebar);
  root.style.setProperty('--sidebar-ink', readableInk(settings.sidebar));
  root.style.setProperty('--titlebar', settings.titlebar);
  root.style.setProperty('--titlebar-ink', readableInk(settings.titlebar));
  root.dataset.motion = settings.motion ? 'on' : 'off';
  root.classList.toggle('desktop', Boolean(window.mosqueDesktop));
  applyIcon(settings.icon);
  window.mosqueDesktop?.setChrome?.({ titleBar: settings.titlebar, symbol: readableInk(settings.titlebar), icon: settings.icon });
}

export function money(amount: number) {
  const locale = active.locale === 'ar' ? 'ar' : active.locale === 'so' ? 'so-SO' : 'en-GB';
  return new Intl.NumberFormat(locale, { style: 'currency', currency: active.currency }).format(amount);
}

export function buildTheme(settings: Settings) {
  const accent = accentOf(settings);
  const font = fontOf(settings);
  return {
    ...webLightTheme,
    fontFamilyBase: `${settings.locale === 'ar' ? "'Noto Naskh Arabic', " : ''}${font.body}`,
    colorBrandBackground: accent.accent,
    colorBrandBackgroundHover: accent.hover,
    colorBrandBackgroundPressed: accent.pressed,
    colorBrandBackgroundSelected: accent.accent,
    colorBrandBackground2: accent.soft,
    colorBrandForeground1: accent.accent,
    colorBrandForeground2: accent.ink,
    colorBrandStroke1: accent.accent,
    colorCompoundBrandBackground: accent.accent,
    colorCompoundBrandBackgroundHover: accent.hover,
    colorCompoundBrandBackgroundPressed: accent.pressed,
    colorCompoundBrandForeground1: accent.accent,
    colorCompoundBrandForeground1Hover: accent.hover,
    colorCompoundBrandForeground1Pressed: accent.pressed,
    colorCompoundBrandStroke: accent.accent,
    colorCompoundBrandStrokeHover: accent.hover,
    colorCompoundBrandStrokePressed: accent.pressed,
    colorNeutralForeground2BrandHover: accent.accent,
    colorNeutralForeground2BrandPressed: accent.pressed,
    colorNeutralForeground2BrandSelected: accent.ink,
    colorNeutralStroke1: settings.border,
    colorNeutralStroke2: settings.border,
    colorNeutralStrokeAccessible: settings.border,
    colorNeutralForegroundOnBrand: onBrandText(accent.accent),
    colorNeutralForegroundOnBrandHover: onBrandText(accent.hover),
    colorNeutralForegroundOnBrandPressed: onBrandText(accent.pressed),
    colorNeutralForegroundOnBrandSelected: onBrandText(accent.accent)
  };
}

function imageValue(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith('data:image/png;base64,')) return '';
  return value.length <= 350_000 ? value : '';
}

export const APP_ICON = appIconUrl;

function applyIcon(icon: string) {
  const existing = document.querySelector<HTMLLinkElement>('link[data-app-icon]');
  const link = existing ?? document.createElement('link');
  link.rel = 'icon';
  link.setAttribute('data-app-icon', '');
  link.href = icon || APP_ICON;
  if (!existing) document.head.appendChild(link);
}

function accentFromHex(hex: string): Accent {
  const accent = hex.toLowerCase();
  return {
    id: 'custom',
    name: 'Custom',
    accent,
    hover: shadeHex(accent, -0.14),
    pressed: shadeHex(accent, -0.28),
    soft: shadeHex(accent, 0.88),
    ink: shadeHex(accent, -0.22),
    banner: `linear-gradient(115deg,${shadeHex(accent, -0.58)} 0%,${shadeHex(accent, -0.3)} 48%,${accent} 100%)`
  };
}

function onBrandText(hex: string) {
  return luminance(hex) > 0.62 ? '#1c2430' : '#ffffff';
}

function shadeHex(hex: string, amount: number) {
  const { r, g, b } = hexToRgb(hex);
  const target = amount < 0 ? 0 : 255;
  const mix = Math.abs(amount);
  return rgbToHex(r + (target - r) * mix, g + (target - g) * mix, b + (target - b) * mix);
}

function luminance(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function hexToRgb(hex: string) {
  const value = hex.replace('#', '');
  return { r: parseInt(value.slice(0, 2), 16), g: parseInt(value.slice(2, 4), 16), b: parseInt(value.slice(4, 6), 16) };
}

function rgbToHex(r: number, g: number, b: number) {
  const part = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}
