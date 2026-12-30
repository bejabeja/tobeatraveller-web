import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { countryFlag, countryName, searchCountryCodes, updateMyDeclaredCountries } from '@tobeatraveller/shared';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';

// The owner picks the countries they have been to without a trip or entry
// behind them. `lockedCodes` are already earned through activity: shown as
// marked, but not something to add or remove here.
const CountryPickerModal = ({ visible, onClose, onSaved, initialSelected = [], lockedCodes = [] }) => {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(() => new Set(initialSelected));
  const [saving, setSaving] = useState(false);
  const locked = useMemo(() => new Set(lockedCodes), [lockedCodes]);
  const codes = useMemo(() => searchCountryCodes(query, i18n.language), [query, i18n.language]);

  // Each opening starts from what is saved, not from an unsaved earlier edit.
  useEffect(() => {
    if (!visible) return;
    setSelected(new Set(initialSelected));
    setQuery('');
    // Only on opening: initialSelected is a new array on every parent render.
  }, [visible]);

  const toggle = (code) => {
    const next = new Set(selected);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setSelected(next);
  };

  const save = async () => {
    setSaving(true);
    try {
      const codes = [...selected];
      await updateMyDeclaredCountries(codes);
      onSaved(codes);
    } catch {
      Alert.alert(t('passport.pickerSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const markedCount = new Set([...selected, ...locked]).size;

  const renderCountry = ({ item: code }) => {
    const isLocked = locked.has(code);
    const isChecked = isLocked || selected.has(code);
    return (
      <TouchableOpacity
        style={[styles.row, isChecked && styles.rowChecked]}
        onPress={() => toggle(code)}
        disabled={isLocked}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isChecked, disabled: isLocked }}
        accessibilityLabel={countryName(code, i18n.language)}
      >
        <Text style={styles.flag}>{countryFlag(code)}</Text>
        <Text style={styles.name} numberOfLines={1}>{countryName(code, i18n.language)}</Text>
        {isLocked
          ? <Text style={styles.earned}>{t('passport.pickerEarned')}</Text>
          : <Ionicons name={isChecked ? 'checkbox' : 'square-outline'} size={22} color={isChecked ? COLORS.accent : THEME.secondary} />}
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {/* Keeps the save button above the keyboard while searching. */}
      <KeyboardAvoidingView
        style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel={t('common.cancel')}>
            <Ionicons name="close" size={24} color={THEME.paragraph} />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>{t('passport.pickerTitle')}</Text>
        </View>

        <TextInput
          style={styles.search}
          value={query}
          onChangeText={setQuery}
          placeholder={t('passport.pickerSearch')}
          accessibilityLabel={t('passport.pickerSearch')}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        <Text style={styles.count} accessibilityLiveRegion="polite">{t('passport.pickerSelected', { count: markedCount })}</Text>

        <FlatList showsVerticalScrollIndicator={false}
          data={codes}
          keyExtractor={code => code}
          renderItem={renderCountry}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>{t('passport.pickerNoResults')}</Text>}
        />

        <View style={styles.footer}>
          <TouchableOpacity style={[styles.saveBtn, saving && styles.saveBtnDisabled]} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('passport.pickerSave')}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: THEME.page,
  },
  title: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  search: {
    margin: 16, marginBottom: 6, paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: RADIUS.control, borderWidth: 1, borderColor: THEME.control, backgroundColor: THEME.surface, fontSize: TEXT.body,
  },
  count: { marginHorizontal: 16, marginBottom: 6, fontSize: TEXT.label, fontWeight: '600', color: THEME.secondary },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 6 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: RADIUS.control, borderWidth: 1, borderColor: THEME.line, backgroundColor: THEME.surface,
  },
  rowChecked: { borderColor: COLORS.accent, backgroundColor: THEME.accentLight },
  flag: { fontSize: TEXT.page },
  name: { flex: 1, fontSize: TEXT.body, color: THEME.text },
  earned: { fontSize: TEXT.label, color: THEME.secondary },
  empty: { marginTop: 24, textAlign: 'center', color: THEME.secondary },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: THEME.line, backgroundColor: THEME.surface },
  saveBtn: { minHeight: TOUCH_SIZE, justifyContent: 'center', borderRadius: RADIUS.control, alignItems: 'center', backgroundColor: COLORS.primary },
  saveBtnDisabled: { opacity: 0.6 },
  saveText: { fontSize: TEXT.body, fontWeight: '700', color: '#fff' },
});

export default CountryPickerModal;
