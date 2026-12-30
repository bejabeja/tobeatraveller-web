import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, FIELD_BOX, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

// A number field's text as the whole number the API takes, or null when empty.
export const wholeNumberOrNull = (text) => {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isInteger(value) ? value : Number.NaN;
};

export const textOf = (value) => (value == null ? '' : String(value));

export const FormHeader = ({ title, onBack }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[formStyles.header, { paddingTop: insets.top + 4 }]}>
      <TouchableOpacity style={formStyles.headerBack} onPress={onBack} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel={t('common.back')}>
        <Ionicons name="chevron-back" size={24} color={THEME.text} />
      </TouchableOpacity>
      <Text style={formStyles.headerTitle}>{title}</Text>
    </View>
  );
};

export const Field = ({ label, hint, style, children }) => (
  <View style={[formStyles.field, style]}>
    <Text style={formStyles.label}>{label}</Text>
    {children}
    {hint && <Text style={formStyles.hint}>{hint}</Text>}
  </View>
);

export const formStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: THEME.page,
  },
  headerBack: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerBackText: { fontSize: TEXT.section, color: THEME.paragraph },
  headerTitle: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  headerSave: { backgroundColor: COLORS.primary, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 16 },
  headerSaveDisabled: { opacity: 0.5 },
  headerSaveText: { color: '#fff', fontWeight: '700', fontSize: TEXT.small },
  scroll: { padding: 16, gap: 14 },
  card: { backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 16, gap: 14 },
  row: { flexDirection: 'row', gap: 10 },
  field: { gap: 6 },
  label: { fontSize: TEXT.small, fontWeight: '600', color: THEME.paragraph },
  hint: { fontSize: TEXT.label, color: THEME.secondary },
  input: FIELD_BOX,
  inputInvalid: { borderColor: THEME.error },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: CHIP,
  chipActive: CHIP_ON,
  chipLabel: CHIP_TEXT,
  chipLabelActive: CHIP_TEXT_ON,
  error: { color: THEME.error, fontSize: TEXT.small },
  clearLink: { color: COLORS.accent, fontSize: TEXT.small, fontWeight: '600' },
});
