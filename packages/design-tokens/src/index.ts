export const DOORSTEP_BRAND = {
  name: 'Doorstep',
  tagline: 'Delivered by a student heading your way.',
  stepperSubTagline: 'Earn on your way',
  pilotLabel: 'University of Ghana, Legon Pilot',
} as const;

export const DOORSTEP_COLORS = {
  stepIndigo: '#3426B8',
  stepIndigoDark: '#261B8F',
  sunriseAmber: '#FFB020',
  routeTeal: '#0E8A67',
  ink: '#171A2B',
  paper: '#FFF8EC',
  surfaceWhite: '#FFFFFF',
  alertRed: '#D92D20',
  mutedGrey: '#667085',
  borderSubtle: '#E4E7EC',
} as const;

export const DOORSTEP_TYPOGRAPHY = {
  fontFamilySans:
    '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  bodyMinPx: 16,
  lineHeightBody: 1.5,
  fontVariantNumericMoney: 'tabular-nums',
} as const;

export const DOORSTEP_SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  minTapTargetPx: 48,
} as const;

export function formatPesewasToGhs(amountPesewas: number): string {
  const safePesewas = Math.trunc(amountPesewas);
  const sign = safePesewas < 0 ? '-' : '';
  const abs = Math.abs(safePesewas);
  const cedis = Math.floor(abs / 100);
  const pesewas = String(abs % 100).padStart(2, '0');
  return `${sign}GH₵${cedis}.${pesewas}`;
}
