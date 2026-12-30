import { Platform } from 'react-native';
import { COLORS } from '@tobeatraveller/shared';

// Re-export so mobile components import from one place
export { COLORS };

// The web's design tokens (client/src/index.scss) for the screens that have its look.
export const THEME = {
  page: '#FBF4EC', surface: '#fff', surfaceMuted: '#EDE4D9',
  text: '#1D2327', paragraph: '#3A4349', secondary: '#5E676D',
  line: '#EDE4D9', control: '#CFC4B6',
  accentLight: '#E6EFEE',
  error: '#A33A2B',
  warningLight: '#FFF4E5', warning: '#8A5A12', warningText: '#5A3A10',
};

export const TEXT = { page: 25, section: 20, subsection: 19, card: 17, body: 15, small: 14, label: 12 };
export const RADIUS = { control: 12, card: 16, pill: 999 };
export const PAGE_GUTTER = 20;
// The smallest anything to be pressed may be.
export const TOUCH_SIZE = 44;

// The box of every field of a form, so they all look the same whatever they hold.
export const FIELD_BOX = {
  minHeight: 52, paddingHorizontal: 14,
  borderWidth: 1.5, borderColor: THEME.control, borderRadius: RADIUS.control,
  backgroundColor: THEME.surface, fontSize: TEXT.body, color: THEME.text,
};

export const shadow = (offsetY, opacity, radius, elevation) =>
  Platform.select({
    web: { boxShadow: `0px ${offsetY}px ${radius}px rgba(0,0,0,${opacity})` },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: offsetY },
      shadowOpacity: opacity,
      shadowRadius: radius,
      elevation,
    },
  });

export const textShadow = (offsetY, opacity, radius) =>
  Platform.select({
    web: { textShadow: `0px ${offsetY}px ${radius}px rgba(0,0,0,${opacity})` },
    default: {
      textShadowColor: `rgba(0,0,0,${opacity})`,
      textShadowOffset: { width: 0, height: offsetY },
      textShadowRadius: radius,
    },
  });
