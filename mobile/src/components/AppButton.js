import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';

const TEXT_COLORS = { primary: '#fff', outline: COLORS.accent, ghost: THEME.secondary, link: COLORS.accent, danger: THEME.error };

// The buttons of the web: one "primary" per screen, "outline" to go on, "ghost" to leave, "link"
// for what reads as a link and "danger" to delete.
const AppButton = ({ label, onPress, kind = 'primary', icon, disabled = false, style, accessibilityLabel }) => (
  <TouchableOpacity
    style={[styles.button, styles[kind], disabled && styles.disabled, style]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ disabled }}
  >
    {icon && <Ionicons name={icon} size={18} color={TEXT_COLORS[kind]} />}
    <Text style={[styles.label, { color: TEXT_COLORS[kind] }]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 48, paddingHorizontal: 18, borderRadius: RADIUS.control,
  },
  primary: { backgroundColor: COLORS.primary },
  outline: { minHeight: TOUCH_SIZE, borderWidth: 1.5, borderColor: COLORS.accent, backgroundColor: THEME.surface },
  ghost: {},
  danger: {},
  link: { alignSelf: 'flex-start', minHeight: TOUCH_SIZE, paddingHorizontal: 0 },
  disabled: { opacity: 0.5 },
  label: { fontSize: TEXT.body, fontWeight: '600', textAlign: 'center' },
});

export default AppButton;
