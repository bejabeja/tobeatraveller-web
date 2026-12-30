import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { packingCategories } from '@tobeatraveller/shared';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, FIELD_BOX, RADIUS, shadow, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';

const NAME_MAX_LENGTH = 255;
const MAX_QUANTITY = 99;

// Renaming something, moving it to another category or saying how many to
// take. One means just the thing, with no number next to it.
const PackingItemFormModal = ({ item, categoryLabel, onClose, onSubmit }) => {
  const { t } = useTranslation();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState(item.category);
  const [quantity, setQuantity] = useState(item.quantity ?? 1);
  const [nameMissing, setNameMissing] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      setNameMissing(true);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), category, quantity: quantity > 1 ? quantity : null });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">{p('editItem')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel={t('common.close')}>
              <Ionicons name="close" size={22} color={THEME.secondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>{p('itemName')}</Text>
            <TextInput
              style={[styles.input, nameMissing && styles.inputError]}
              value={name}
              onChangeText={(value) => { setName(value); setNameMissing(false); }}
              maxLength={NAME_MAX_LENGTH}
              accessibilityLabel={p('itemName')}
            />
            {nameMissing && <Text style={styles.error}>{t('validation.nameRequired')}</Text>}

            <Text style={styles.label}>{p('categoryLabel')}</Text>
            <View style={styles.chips}>
              {packingCategories.map(({ value }) => {
                const selected = category === value;
                return (
                  <TouchableOpacity
                    key={value}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setCategory(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{categoryLabel(value)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>{p('quantity')}</Text>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={[styles.stepperBtn, quantity <= 1 && styles.stepperBtnDisabled]}
                onPress={() => setQuantity(value => Math.max(1, value - 1))}
                disabled={quantity <= 1}
                accessibilityRole="button"
                accessibilityLabel={p('quantityLess')}
              >
                <Ionicons name="remove" size={18} color={THEME.paragraph} />
              </TouchableOpacity>
              <Text style={styles.stepperValue} accessibilityLabel={`${p('quantity')}: ${quantity}`}>{quantity}</Text>
              <TouchableOpacity
                style={[styles.stepperBtn, quantity >= MAX_QUANTITY && styles.stepperBtnDisabled]}
                onPress={() => setQuantity(value => Math.min(MAX_QUANTITY, value + 1))}
                disabled={quantity >= MAX_QUANTITY}
                accessibilityRole="button"
                accessibilityLabel={p('quantityMore')}
              >
                <Ionicons name="add" size={18} color={THEME.paragraph} />
              </TouchableOpacity>
              <Text style={styles.hint}>{p('quantityHint')}</Text>
            </View>

            <TouchableOpacity style={[styles.submit, saving && styles.submitDisabled]} onPress={submit} disabled={saving} accessibilityRole="button">
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>{t('common.save')}</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.5)' },
  sheet: {
    maxHeight: '90%', backgroundColor: THEME.surface,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    ...shadow(-4, 0.12, 16, 8),
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16,
  },
  title: { fontSize: TEXT.card, fontWeight: '700', color: THEME.text },
  body: { padding: 20, gap: 10, paddingBottom: 32 },
  label: { fontSize: TEXT.small, fontWeight: '600', color: THEME.paragraph, marginTop: 4 },
  input: FIELD_BOX,
  inputError: { borderColor: THEME.error },
  error: { fontSize: TEXT.label, color: THEME.error },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: CHIP,
  chipSelected: CHIP_ON,
  chipText: CHIP_TEXT,
  chipTextSelected: CHIP_TEXT_ON,
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  stepperBtn: {
    width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
    backgroundColor: THEME.surface, borderWidth: 1, borderColor: THEME.control,
  },
  stepperBtnDisabled: { opacity: 0.4 },
  stepperValue: { fontSize: TEXT.subsection, fontWeight: '700', color: THEME.text, minWidth: 24, textAlign: 'center' },
  hint: { flex: 1, minWidth: 140, fontSize: TEXT.label, color: THEME.secondary },
  submit: {
    marginTop: 8, backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
  },
  submitDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: TEXT.body },
});

export default PackingItemFormModal;
