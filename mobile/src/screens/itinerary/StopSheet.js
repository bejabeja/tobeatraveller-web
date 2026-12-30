import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { placeCategoriesToPick, placeName, stepNameHintKey } from '@tobeatraveller/shared';
import AppButton from '../../components/AppButton';
import { getStepConfig } from '../../utils/stepConfig';
import { THEME } from '../../utils/styles';
import { DestinationField } from './DestinationField';
import { Field, s } from './ItineraryFormShared';

const placeOf = ({ name, lat, lon }) => (lat || lon ? { name, label: name, coordinates: { lat, lon } } : null);

// One stop of a route, to be changed or added. Give it the stop's key, so it starts again with another.
const StopSheet = ({ stop, onSave, onRemove, onClose }) => {
  const { t } = useTranslation();
  const ce = (key) => t(`createExperience.${key}`);
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(stop);
  const [place, setPlace] = useState(() => placeOf(stop));
  const change = (patch) => setDraft((current) => ({ ...current, ...patch }));

  // Something typed and not chosen from the list is no place: the stop stays where it was.
  const choosePlace = (chosen) => {
    setPlace(chosen);
    if (!chosen) return;
    setDraft((current) => ({
      ...current,
      name: current.name.trim() || placeName(chosen),
      lat: chosen.coordinates?.lat ?? 0,
      lon: chosen.coordinates?.lon ?? 0,
    }));
  };

  const save = () => {
    const name = draft.name.trim() || stop.name;
    if (name) onSave({ ...draft, name });
    else onClose();
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[s.modalSheet, styles.sheet, { paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={[s.modalTitle, styles.title]} accessibilityRole="header">{ce(stop.name ? 'editMoment' : 'addMoment')}</Text>
            <TouchableOpacity style={s.iconBtn} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')}>
              <Ionicons name="close" size={22} color={THEME.paragraph} />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Field label={ce('momentName')}>
              <TextInput
                style={s.input}
                value={draft.name}
                onChangeText={(name) => change({ name })}
                placeholder={t(stepNameHintKey(draft.category) ?? 'createExperience.nameMomentHint')}
                placeholderTextColor={THEME.secondary}
                accessibilityLabel={ce('momentName')}
                maxLength={100}
              />
            </Field>
            <DestinationField label={ce('locationLabel')} placeholder={ce('locationPlaceholder')} value={place} onChange={choosePlace} />
            <Field label={ce('typeLabel')}>
              <View style={s.chipsRow}>
                {placeCategoriesToPick(draft.category).map(({ value }) => {
                  const selected = draft.category === value;
                  return (
                    <TouchableOpacity
                      key={value}
                      style={[s.chip, selected && s.chipSelected]}
                      onPress={() => change({ category: value })}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <Ionicons name={getStepConfig(value).icon} size={16} color={selected ? '#fff' : THEME.paragraph} />
                      <Text style={[s.chipLabel, selected && s.chipLabelSelected]}>{t(`placeCategories.${value}`)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Field>
            <Field label={ce('momentDetails')}>
              <TextInput
                style={[s.input, s.textarea]}
                value={draft.description}
                onChangeText={(description) => change({ description })}
                placeholder={ce('detailsHint')}
                placeholderTextColor={THEME.secondary}
                accessibilityLabel={ce('momentDetails')}
                multiline
                maxLength={500}
              />
            </Field>
            <Field label={ce('yourStory')}>
              <TextInput
                style={[s.input, s.textarea]}
                value={draft.personalNote}
                onChangeText={(personalNote) => change({ personalNote })}
                placeholder={ce('whyPlaceHint')}
                placeholderTextColor={THEME.secondary}
                accessibilityLabel={ce('yourStory')}
                multiline
                maxLength={300}
              />
            </Field>
          </ScrollView>
          <View style={styles.actions}>
            {!!stop.name && <AppButton kind="danger" label={ce('remove')} onPress={() => onRemove(stop._key)} />}
            <AppButton style={styles.done} label={ce('done')} onPress={save} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  sheet: { maxHeight: '92%', paddingTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  title: { flex: 1, marginBottom: 0 },
  actions: { flexDirection: 'row', gap: 12, paddingTop: 12 },
  done: { flex: 1 },
});

export default StopSheet;
