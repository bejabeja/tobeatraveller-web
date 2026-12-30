import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  KeyboardAvoidingView, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';
import { decimalPlaceholder, supplyCategories, supplyItemSchema, supplyUnits, translateValidationMessage } from '@tobeatraveller/shared';
import { newEntityId, runOrQueue } from '../../offline/outbox';
import { CHANGE_KINDS, COLLECTIONS } from '@tobeatraveller/shared';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, FIELD_BOX, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import SaveBar from '../../components/SaveBar';
import { Field } from '../itinerary/ItineraryFormShared';
import { supplyIcon } from '../../utils/contentIcons';

const AMOUNT_DECIMALS = 2;

const MAX_SUGGESTIONS = 5;

const SupplyFormScreen = ({ navigation, route }) => {
  const { t, i18n } = useTranslation();
  const s = (key, vars) => t(`supplies.${key}`, vars);
  const insets = useSafeAreaInsets();
  const { listType, item = null, existingItems = [] } = route.params ?? {};
  const isEditing = !!item;

  const [name, setName] = useState(item?.name ?? '');
  const [suggestions, setSuggestions] = useState([]);
  const [category, setCategory] = useState(item?.category ?? 'food');
  const [amount, setAmount] = useState(item?.amount != null ? String(item.amount) : '');
  const [unit, setUnit] = useState(item?.unit ?? 'units');
  const [notes, setNotes] = useState(item?.notes ?? '');
  // The note is rare, so it starts folded unless there already is one.
  const [showNotes, setShowNotes] = useState(Boolean(item?.notes));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const leaveWithoutAsking = useDiscardGuard(navigation, isDirty);

  // The guard asks if there are unsaved changes, so going back is just going back.
  const handleBack = () => navigation.goBack();

  const handleNameChange = (value) => {
    setName(value);
    setErrors(e => ({ ...e, name: null }));
    setIsDirty(true);
    if (!value.trim()) { setSuggestions([]); return; }
    const query = value.trim().toLowerCase();
    const matches = existingItems.filter(existing =>
      existing.name.toLowerCase().includes(query) && existing.name.toLowerCase() !== query
    ).slice(0, MAX_SUGGESTIONS);
    setSuggestions(matches);
  };

  const selectSuggestion = (suggestion) => {
    setName(suggestion.name);
    setUnit(suggestion.unit);
    setCategory(suggestion.category);
    setSuggestions([]);
  };

  const handleSave = async () => {
    const parsed = supplyItemSchema.safeParse({ name, category, amount, unit, notes });
    if (!parsed.success) {
      const fieldErrors = {};
      parsed.error.issues.forEach(e => { fieldErrors[e.path[0]] = translateValidationMessage(t, e.message); });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setSubmitError(null);
    setSaving(true);
    const data = parsed.data;
    const payload = {
      name: data.name.trim(),
      category: data.category,
      amount: data.amount,
      unit: data.unit,
      notes: data.notes || null,
    };
    const entityId = isEditing ? item.id : newEntityId();
    try {
      await runOrQueue({
        collection: listType === 'shopping' ? COLLECTIONS.SHOPPING_LIST : COLLECTIONS.INVENTORY,
        kind: isEditing ? CHANGE_KINDS.UPDATE : CHANGE_KINDS.CREATE,
        entityId,
        payload: isEditing ? payload : { ...payload, id: entityId },
        label: payload.name,
      });
      leaveWithoutAsking();
      navigation.goBack();
    } catch (err) {
      setSubmitError(err?.message || s('saveError'));
    } finally {
      setSaving(false);
    }
  };

  const allowsDecimals = supplyUnits.find(u => u.value === unit)?.allowsDecimals ?? true;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity
          style={styles.headerBack}
          onPress={handleBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEditing ? s('editItem') : s('addItem')}</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <Field label={s('nameLabel')} error={errors.name}>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={handleNameChange}
                onBlur={() => setTimeout(() => setSuggestions([]), 150)}
                placeholder={s('namePlaceholder')}
                placeholderTextColor={THEME.secondary}
                maxLength={255}
              />
              {suggestions.length > 0 && (
                <View style={styles.suggestions}>
                  {suggestions.map((sug, i) => (
                    <TouchableOpacity
                      key={`${sug.name}-${sug.unit}`}
                      style={[styles.suggestion, i < suggestions.length - 1 && styles.suggestionBorder]}
                      onPress={() => selectSuggestion(sug)}
                    >
                      <Text style={styles.suggestionName}>{sug.name}</Text>
                      <Text style={styles.suggestionUnit}> · {s(`unit.${sug.unit}`, sug.unit)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </Field>

            <View style={styles.row}>
              <Field label={s('amountLabel')} error={errors.amount} style={{ flex: 1 }}>
                <TextInput
                  style={styles.input}
                  value={amount}
                  onChangeText={v => { setAmount(v); setErrors(e => ({ ...e, amount: null })); setIsDirty(true); }}
                  placeholder={allowsDecimals ? decimalPlaceholder(i18n.language, AMOUNT_DECIMALS) : '0'}
                  placeholderTextColor={THEME.secondary}
                  keyboardType={allowsDecimals ? 'decimal-pad' : 'number-pad'}
                />
              </Field>
            </View>

            <Field label={s('unitLabel')} error={errors.unit}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {supplyUnits.map(u => (
                  <TouchableOpacity
                    key={u.value}
                    style={[styles.chip, unit === u.value && styles.chipActive]}
                    onPress={() => { setUnit(u.value); setErrors(e => ({ ...e, unit: null })); setIsDirty(true); }}
                  >
                    <Text style={[styles.chipLabel, unit === u.value && styles.chipLabelActive]}>
                      {s(`unit.${u.value}`, u.label)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </Field>

            <Field label={s('categoryLabel')} error={errors.category}>
              <View style={styles.categoryChips}>
                {supplyCategories.map(cat => (
                  <TouchableOpacity
                    key={cat.value}
                    style={[styles.chip, category === cat.value && styles.chipActive]}
                    onPress={() => { setCategory(cat.value); setErrors(e => ({ ...e, category: null })); setIsDirty(true); }}
                  >
                    <MaterialCommunityIcons name={supplyIcon(cat.value)} size={18} color={category === cat.value ? '#fff' : THEME.paragraph} />
                    <Text style={[styles.chipLabel, category === cat.value && styles.chipLabelActive]}>
                      {s(`category.${cat.value}`, cat.label)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Field>

            {showNotes ? (
              <Field label={s('notesLabel')} error={errors.notes} hint={`${notes.length}/500`} hintWarn={notes.length > 450}>
                <TextInput
                  style={[styles.input, styles.textarea]}
                  value={notes}
                  onChangeText={v => { setNotes(v); setErrors(e => ({ ...e, notes: null })); setIsDirty(true); }}
                  multiline
                  maxLength={500}
                />
              </Field>
            ) : (
              <TouchableOpacity style={styles.notesToggle} onPress={() => setShowNotes(true)} accessibilityRole="button">
                <Text style={styles.notesToggleText}>+ {s('addNote')}</Text>
              </TouchableOpacity>
            )}
          </View>

          {submitError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{submitError}</Text>
            </View>
          )}
        </ScrollView>
        <SaveBar onSave={handleSave} saving={saving} />
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: THEME.page,
  },
  headerBack: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },

  scroll: { padding: 16, gap: 14 },

  card: {
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 16,
  },

  row: { flexDirection: 'row' },

  input: FIELD_BOX,
  textarea: { minHeight: 80, textAlignVertical: 'top' },

  suggestions: {
    marginTop: 6, borderWidth: 1, borderColor: THEME.line, borderRadius: RADIUS.control,
    backgroundColor: THEME.surface, overflow: 'hidden',
  },
  suggestion: { flexDirection: 'row', alignItems: 'baseline', paddingVertical: 10, paddingHorizontal: 12 },
  suggestionBorder: { borderBottomWidth: 1, borderBottomColor: THEME.line },
  suggestionName: { fontSize: TEXT.small, color: THEME.text, fontWeight: '600' },
  suggestionUnit: { fontSize: TEXT.label, color: THEME.secondary },

  chips: { gap: 8, paddingVertical: 2 },
  categoryChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  notesToggle: { alignSelf: 'flex-start', paddingVertical: 4 },
  notesToggleText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
  chip: CHIP,
  chipActive: CHIP_ON,
  chipLabel: CHIP_TEXT,
  chipLabelActive: CHIP_TEXT_ON,

  errorBanner: {
    backgroundColor: THEME.errorLight, borderRadius: RADIUS.control, padding: 12,
    borderWidth: 1, borderColor: THEME.error,
  },
  errorBannerText: { color: THEME.error, fontSize: TEXT.small },
});

export default SupplyFormScreen;
