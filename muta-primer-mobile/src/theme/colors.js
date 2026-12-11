// Theme colors matching Figma design and device screenshots
export const colors = {
  // Backgrounds
  background: '#0B111E',
  backgroundCard: '#131B2E',
  backgroundCardElevated: '#1A253D',
  backgroundInput: '#0E1626',
  backgroundOverlay: 'rgba(11, 17, 30, 0.85)',

  // Borders
  border: '#1F2D47',
  borderHighlight: '#2A3C5E',
  borderFocus: '#00E5B0',

  // Brand / Accents
  primary: '#00E5B0',          // Electric Teal / Mint Accent
  primaryHover: '#00C49F',
  primaryMuted: 'rgba(0, 229, 176, 0.15)',
  primaryLight: '#34D399',

  secondary: '#8B5CF6',        // Purple for Simulation / FASTA
  secondaryHover: '#7C3AED',
  secondaryMuted: 'rgba(139, 92, 246, 0.15)',

  cyan: '#06B6D4',
  cyanMuted: 'rgba(6, 182, 212, 0.15)',

  blue: '#3B82F6',
  blueMuted: 'rgba(59, 130, 246, 0.15)',

  // Status & Risk Badges
  success: '#10B981',          // High score / Conserved
  successMuted: 'rgba(16, 185, 129, 0.15)',
  warning: '#F59E0B',          // Medium / Reduced
  warningMuted: 'rgba(245, 158, 11, 0.15)',
  danger: '#EF4444',           // High Risk / Binding Lost
  dangerMuted: 'rgba(239, 68, 68, 0.15)',

  // Typography
  textPrimary: '#FFFFFF',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textPlaceholder: '#475569',
  textHighlight: '#00E5B0',

  // Biological DNA Base Colors
  bases: {
    A: '#10B981', // Green (Adenine)
    T: '#EF4444', // Red (Thymine)
    G: '#3B82F6', // Blue (Guanine)
    C: '#F59E0B', // Amber (Cytosine)
    N: '#94A3B8',
  },
};
