export const COLORS = {
  primary:     '#B5501B',
  primaryDark: '#8E3E14',
  accent:      '#1E4E55',
  accentDark:  '#163B41',
  bg:          '#FFF8F3',
  bgLight:     '#F7E7DA',
  text:        '#1C1C1E',
  textSub:     '#6B6B6B',
  border:      '#E5E7EB',
};

// CSS custom property names → COLORS key mapping
// Used by web client to inject CSS variables from shared
export const CSS_VAR_MAP = {
  '--primary-color':       'primary',
  '--primary-color-hover': 'primaryDark',
  '--accent-color':        'accent',
  '--accent-color-dark':   'accentDark',
  '--primary-light':       'bgLight',
};
