import { Platform } from 'react-native';
import { COLORS } from '@tobeatraveller/shared';

// Re-export so mobile components import from one place
export { COLORS };

// The box of every field of a form, so they all look the same whatever they hold.
export const FIELD_BOX = {
  minHeight: 52, paddingHorizontal: 14,
  borderWidth: 1.5, borderColor: '#CFC4B6', borderRadius: 12,
  backgroundColor: '#fff', fontSize: 16, color: '#111827',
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
