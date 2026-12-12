import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { shadow } from '../../utils/styles';

// A number field's text as the whole number the API takes, or null when empty.
export const wholeNumberOrNull = (text) => {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isInteger(value) ? value : Number.NaN;
};

export const textOf = (value) => (value == null ? '' : String(value));

export const FormHeader = ({ title, saving, onBack, onSave }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[formStyles.header, { paddingTop: insets.top + 4 }]}>
      <TouchableOpacity style={formStyles.headerBack} onPress={onBack} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel={t('common.back')}>
        <Text style={formStyles.headerBackText}>←</Text>
      </TouchableOpacity>
      <Text style={formStyles.headerTitle}>{title}</Text>
      <TouchableOpacity style={[formStyles.headerSave, saving && formStyles.headerSaveDisabled]} onPress={onSave} disabled={saving} accessibilityRole="button">
        <Text style={formStyles.headerSaveText}>{saving ? t('common.saving') : t('common.save')}</Text>
      </TouchableOpacity>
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
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb', ...shadow(2, 0.05, 6, 2),
  },
  headerBack: { padding: 8, marginRight: 4 },
  headerBackText: { fontSize: 20, color: '#374151' },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: '#111827', textAlign: 'center' },
  headerSave: { backgroundColor: '#B5501B', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 16 },
  headerSaveDisabled: { opacity: 0.5 },
  headerSaveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  scroll: { padding: 16, gap: 14 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 14, ...shadow(2, 0.06, 8, 2) },
  row: { flexDirection: 'row', gap: 10 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151' },
  hint: { fontSize: 12, color: '#6b7280' },
  input: {
    borderWidth: 1.5, borderColor: '#dde3ec', borderRadius: 10, backgroundColor: '#f7f9fc',
    paddingVertical: 11, paddingHorizontal: 13, fontSize: 15, color: '#111827',
  },
  inputInvalid: { borderColor: '#b42318' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderColor: '#dde3ec', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: '#fff' },
  chipActive: { borderColor: '#B5501B', backgroundColor: '#fdf1ea' },
  chipLabel: { fontSize: 13, color: '#374151' },
  chipLabelActive: { color: '#8a3b12', fontWeight: '700' },
  error: { color: '#b42318', fontSize: 13 },
  clearLink: { color: '#B5501B', fontSize: 13, fontWeight: '600' },
});
