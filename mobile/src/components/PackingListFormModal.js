import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { FREE_PLAN_LIMITS, PACKING_LIST_NAME_MAX_LENGTH, PACKING_TEMPLATES, packingTemplateOptions } from '@tobeatraveller/shared';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, RADIUS, shadow, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';
import { PACKING_TEMPLATE_ICONS } from '../utils/contentIcons';

// Creating a packing list (a name, what it starts with and, if they like,
// the trip it's for) or renaming one (only the name). Once the free plan's
// lists are used up, it offers Premium.
const PackingListFormModal = ({
  visible, title, submitLabel, initialName = '', withTemplates = false, capReached = false,
  trips = [], initialTripId = null, initialTemplate = PACKING_TEMPLATES.EMPTY,
  onClose, onSubmit, onSeePlans,
}) => {
  const { t } = useTranslation();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const [template, setTemplate] = useState(initialTemplate);
  const [tripId, setTripId] = useState(initialTripId);
  const [name, setName] = useState(initialName);
  // Until they type a name of their own, it follows the template chosen.
  const [nameTouched, setNameTouched] = useState(Boolean(initialName));
  const [nameMissing, setNameMissing] = useState(false);
  const [saving, setSaving] = useState(false);

  const templateName = (id) => p(`templates.${id}.name`);
  // Named after its trip, or else after its template, until they type a name.
  // A trip's title can be longer than a list's name may be.
  const suggestedName = trips.find(trip => trip.id === tripId)?.title.slice(0, PACKING_LIST_NAME_MAX_LENGTH)
    ?? (template === PACKING_TEMPLATES.EMPTY ? '' : templateName(template));
  const shownName = nameTouched ? name : suggestedName;

  const submit = async () => {
    const finalName = shownName.trim();
    if (!finalName) {
      setNameMissing(true);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ name: finalName, template, itineraryId: tripId });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel={t('common.close')}>
              <Ionicons name="close" size={22} color={THEME.secondary} />
            </TouchableOpacity>
          </View>

          {capReached ? (
            <View style={styles.cap}>
              <Ionicons name="lock-closed-outline" size={32} color={COLORS.accent} />
              <Text style={styles.capTitle}>{p('listCapTitle', { limit: FREE_PLAN_LIMITS.packingLists })}</Text>
              <Text style={styles.capDesc}>{p('listCapDesc')}</Text>
              <TouchableOpacity style={styles.submit} onPress={onSeePlans} accessibilityRole="button">
                <Text style={styles.submitText}>{t('premium.requiredCta')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {withTemplates && (
                <>
                  <Text style={styles.label}>{p('startWith')}</Text>
                  {packingTemplateOptions.map(({ id }) => {
                    const selected = template === id;
                    return (
                      <TouchableOpacity
                        key={id}
                        style={[styles.template, selected && styles.templateSelected]}
                        onPress={() => { setTemplate(id); setNameMissing(false); }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                      >
                        <MaterialCommunityIcons name={PACKING_TEMPLATE_ICONS[id]} size={24} color={selected ? COLORS.accent : THEME.paragraph} />
                        <View style={styles.templateText}>
                          <Text style={styles.templateName}>{templateName(id)}</Text>
                          <Text style={styles.templateDesc}>{p(`templates.${id}.desc`)}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </>
              )}

              {withTemplates && trips.length > 0 && (
                <>
                  <Text style={styles.label}>{p('tripLabel')}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tripChips} keyboardShouldPersistTaps="handled">
                    {[{ id: null, title: p('noTrip') }, ...trips].map((trip) => {
                      const selected = tripId === trip.id;
                      return (
                        <TouchableOpacity
                          key={trip.id ?? 'none'}
                          style={[styles.tripChip, selected && styles.tripChipSelected]}
                          onPress={() => setTripId(trip.id)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected }}
                        >
                          <Text style={[styles.tripChipText, selected && styles.tripChipTextSelected]} numberOfLines={1}>{trip.title}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <Text style={styles.label}>{p('listName')}</Text>
              <TextInput
                style={[styles.input, nameMissing && styles.inputError]}
                value={shownName}
                onChangeText={(value) => { setName(value); setNameTouched(true); setNameMissing(false); }}
                maxLength={PACKING_LIST_NAME_MAX_LENGTH}
                autoFocus={!withTemplates}
                accessibilityLabel={p('listName')}
                returnKeyType="done"
                onSubmitEditing={submit}
              />
              {nameMissing && <Text style={styles.error}>{t('validation.nameRequired')}</Text>}

              <TouchableOpacity style={[styles.submit, saving && styles.submitDisabled]} onPress={submit} disabled={saving} accessibilityRole="button">
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>{submitLabel}</Text>}
              </TouchableOpacity>
            </ScrollView>
          )}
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
  template: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 12, borderRadius: RADIUS.control, borderWidth: 1.5, borderColor: THEME.line,
  },
  templateSelected: { borderColor: COLORS.primary, backgroundColor: THEME.accentLight },
  templateText: { flex: 1 },
  templateName: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text },
  templateDesc: { fontSize: TEXT.label, color: THEME.secondary, marginTop: 2 },
  tripChips: { gap: 6 },
  tripChip: { ...CHIP, maxWidth: 220 },
  tripChipSelected: CHIP_ON,
  tripChipText: CHIP_TEXT,
  tripChipTextSelected: CHIP_TEXT_ON,
  input: {
    borderWidth: 1.5, borderColor: THEME.control, borderRadius: RADIUS.control, backgroundColor: THEME.surface,
    paddingVertical: 11, paddingHorizontal: 13, fontSize: TEXT.body, color: THEME.text,
  },
  inputError: { borderColor: THEME.error },
  error: { fontSize: TEXT.label, color: THEME.error },
  submit: {
    marginTop: 8, backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 24, alignItems: 'center', alignSelf: 'stretch',
  },
  submitDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: TEXT.body },
  cap: { alignItems: 'center', gap: 8, padding: 28 },
  capTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text, textAlign: 'center' },
  capDesc: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center' },
});

export default PackingListFormModal;
