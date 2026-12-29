// Daysure design tokens — mirror the approved design canvas (Design system board).
export const C = {
  harbor: '#0E3C47', // primary ink / dark surfaces
  harborMid: '#155060',
  harborLine: '#24606F',
  harborSoft: '#3C7381',
  mint: '#6EE0AE', // positive accent
  mintSoft: '#D6F3E5',
  paper: '#F7F5F0', // app background
  white: '#FFFFFF',
  line: '#E5E1D8',
  field: '#869194', // outline of boxes you type in
  lineSoft: '#EFEBE3',
  chipLine: '#DCD7CB',
  btnLine: '#CFC9BC',
  sand: '#EAE6DD',
  ink: '#0E3C47',
  inkMuted: '#4D5F63',
  inkFaint: '#5C6C70',
  inkDisabled: '#A5B2B4',
  onDark: '#EEF6F5',
  onDarkMuted: '#A9C6CC',
  link: '#0F6577',
  linkSoft: '#E6F1F2',
  ok: '#1F7A4D',
  okSoft: '#E3F3EA',
  coral: '#FF9877',
  coralDeep: '#DB5F38', // over-limit bars on white (3:1 or better)
  coralSoft: '#FDE9E2',
  coralInk: '#B4401F',
  amberSoft: '#FFF1D6',
  amber: '#8A5100',
  amberInk: '#4A2C00',
  gold: '#E8B04B',
  success: '#2E9E5B',
} as const;

// Category tints used in lists (bg / fg pairs)
export const CAT: Record<string, { bg: string; fg: string; icon: string }> = {
  Food: { bg: '#FCE9DA', fg: '#9A4512', icon: 'food' },
  Transport: { bg: '#E1E9FB', fg: '#2148A8', icon: 'car' },
  Groceries: { bg: '#E3F3EA', fg: '#1F7A4D', icon: 'basket' },
  Shopping: { bg: '#EEF0D6', fg: '#5A6118', icon: 'bag' },
  Fun: { bg: '#F8E1EB', fg: '#8E2752', icon: 'ticket' },
  Health: { bg: '#E6F1F2', fg: '#0F6577', icon: 'heart' },
  Bills: { bg: '#FFF1D6', fg: '#8A5100', icon: 'receipt' },
  Other: { bg: '#EFEBE3', fg: '#4D5F63', icon: 'tag' },
};
export const CATEGORIES = ['Food', 'Transport', 'Groceries', 'Shopping', 'Fun', 'Health', 'Other'] as const;

export const F = {
  // loaded in src/app/_layout.tsx
  display: 'SpaceGrotesk_600SemiBold',
  displayBold: 'SpaceGrotesk_700Bold',
  displayMed: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMed: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const R = { sm: 10, md: 16, lg: 20, xl: 28, pill: 999 } as const;
export const S = { gutter: 20 } as const;

/** Colours + icon for any category, including user-made ones and 'Income'. */
const EXTRA_CAT = [
  { bg: '#E7E4F6', fg: '#4B3F99' },
  { bg: '#DFF0F7', fg: '#13627F' },
  { bg: '#F7E6DC', fg: '#8A3F12' },
  { bg: '#E4EEDB', fg: '#3F6420' },
];
/** People's own categories get a fitting icon when the name gives it away. */
const ICON_WORDS: [RegExp, string][] = [
  [/\b(pets?|dogs?|cats?|vet)\b/i, 'paw'],
  [/\b(gifts?|presents?|donations?|charity)\b/i, 'gift'],
  [/\b(travel|trips?|flights?|holidays?|vacations?)\b/i, 'plane'],
  [/\b(kids?|child(ren)?|school|books?|classes|courses?|education)\b/i, 'book'],
  [/\b(home|house|rent|furniture|garden)\b/i, 'home'],
  [/\b(coffee|tea|cafe|café|snacks?)\b/i, 'coffee'],
];
export function catStyle(name: string): { bg: string; fg: string; icon: string } {
  const known = (CAT as Record<string, { bg: string; fg: string; icon: string }>)[name];
  if (known) return known;
  if (name === 'Income') return { bg: '#DDF3EC', fg: '#0B6B4F', icon: 'income' };
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c = EXTRA_CAT[h % EXTRA_CAT.length];
  return { ...c, icon: ICON_WORDS.find(([re]) => re.test(name))?.[1] ?? 'tag' };
}

/** Soft lift for white cards on the paper background. */
export const SHADOW = '0px 1px 2px rgba(14, 60, 71, 0.04), 0px 8px 24px rgba(14, 60, 71, 0.05)';
