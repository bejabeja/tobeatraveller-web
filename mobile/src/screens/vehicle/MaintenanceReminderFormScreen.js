import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  kmProblem, MAINTENANCE_DEFAULT_INTERVALS, MAINTENANCE_KINDS,
  createMaintenanceReminder, isNetworkError, updateMaintenanceReminder, userFacingError,
} from '@tobeatraveller/shared';
import DateField from '../../components/DateField';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';
import SaveBar from '../../components/SaveBar';
import { Field, FormHeader, formStyles as styles, textOf, wholeNumberOrNull } from './vehicleFormParts';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { MAINTENANCE_ICONS } from '../../utils/contentIcons';
import { THEME } from '../../utils/styles';

const DEFAULT_KIND = 'oil';

// A new reminder starts from what most vans need for its kind, until the intervals are changed.
const MaintenanceReminderFormScreen = ({ navigation, route }) => {
  const { t } = useTranslation();
  const v = (key) => t(`vehicle.${key}`);
  const reminder = route.params?.reminder ?? null;
  const startKind = reminder?.kind ?? DEFAULT_KIND;
  const startIntervals = reminder ?? MAINTENANCE_DEFAULT_INTERVALS[startKind];
  const [fields, setFields] = useState({
    kind: startKind, label: textOf(reminder?.label), dueOn: textOf(reminder?.dueOn), dueKm: textOf(reminder?.dueKm),
    intervalMonths: textOf(startIntervals.intervalMonths), intervalKm: textOf(startIntervals.intervalKm),
  });
  const [intervalsTouched, setIntervalsTouched] = useState(Boolean(reminder));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const leaveWithoutAsking = useDiscardGuard(navigation, isDirty);

  const set = (key) => (value) => {
    setFields((current) => ({ ...current, [key]: value }));
    if (key === 'intervalMonths' || key === 'intervalKm') setIntervalsTouched(true);
    setError(null);
    setIsDirty(true);
  };

  const chooseKind = (kind) => {
    const defaults = MAINTENANCE_DEFAULT_INTERVALS[kind];
    setFields((current) => ({
      ...current, kind,
      ...(intervalsTouched ? {} : { intervalMonths: textOf(defaults.intervalMonths), intervalKm: textOf(defaults.intervalKm) }),
    }));
    setIsDirty(true);
  };

  const save = async () => {
    const numbers = {
      dueKm: wholeNumberOrNull(fields.dueKm),
      intervalMonths: wholeNumberOrNull(fields.intervalMonths),
      intervalKm: wholeNumberOrNull(fields.intervalKm),
    };
    const problem = kmProblem(numbers.dueKm) ?? kmProblem(numbers.intervalKm);
    if (problem) return setError(t(problem));
    if (Number.isNaN(numbers.intervalMonths) || numbers.intervalMonths < 0) return setError(t('validation.invalid'));
    if (!fields.dueOn && numbers.dueKm == null) return setError(t('validation.maintenanceDueRequired'));
    const payload = { kind: fields.kind, label: fields.label.trim() || null, dueOn: fields.dueOn || null, ...numbers };
    setSaving(true);
    try {
      await (reminder ? updateMaintenanceReminder(reminder.id, payload) : createMaintenanceReminder(payload));
      leaveWithoutAsking();
      navigation.goBack();
    } catch (err) {
      setError(isNetworkError(err) ? v('needsConnection') : userFacingError(t, err, v('saveError')));
    } finally {
      setSaving(false);
    }
  };

  const numberInput = (key, labelKey) => (
    <TextInput
      style={styles.input}
      value={fields[key]}
      onChangeText={set(key)}
      keyboardType="number-pad"
      accessibilityLabel={v(labelKey)}
    />
  );

  return (
    <View style={styles.container}>
      <FormHeader title={v(reminder ? 'reminderFormTitleEdit' : 'reminderFormTitleNew')} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Field label={v('kindLabel')}>
              <View style={styles.chips}>
                {MAINTENANCE_KINDS.map((kind) => {
                  const selected = fields.kind === kind;
                  return (
                    <TouchableOpacity
                      key={kind}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() => chooseKind(kind)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <MaterialCommunityIcons name={MAINTENANCE_ICONS[kind]} size={18} color={selected ? '#fff' : THEME.paragraph} />
                      <Text style={[styles.chipLabel, selected && styles.chipLabelActive]}>{t(`vehicle.kind.${kind}`)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Field>
            <Field label={v('labelLabel')}>
              <TextInput style={styles.input} value={fields.label} onChangeText={set('label')} maxLength={80} accessibilityLabel={v('labelLabel')} />
            </Field>
            <View style={styles.row}>
              <Field label={v('dueOnLabel')} style={{ flex: 1 }}>
                <DateField value={fields.dueOn} onChange={set('dueOn')} style={styles.input} accessibilityLabel={v('dueOnLabel')} />
                {fields.dueOn !== '' && (
                  <TouchableOpacity onPress={() => set('dueOn')('')} accessibilityRole="button" hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                    <Text style={styles.clearLink}>{v('clearDate')}</Text>
                  </TouchableOpacity>
                )}
              </Field>
              <Field label={v('dueKmLabel')} style={{ flex: 1 }}>{numberInput('dueKm', 'dueKmLabel')}</Field>
            </View>
            <Text style={styles.hint}>{v('dueHint')}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.label}>{v('repeatTitle')}</Text>
            <View style={styles.row}>
              <Field label={v('intervalMonthsLabel')} style={{ flex: 1 }}>{numberInput('intervalMonths', 'intervalMonthsLabel')}</Field>
              <Field label={v('intervalKmLabel')} style={{ flex: 1 }}>{numberInput('intervalKm', 'intervalKmLabel')}</Field>
            </View>
            <Text style={styles.hint}>{v('repeatHint')}</Text>
          </View>
          {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        </ScrollView>
        <SaveBar onSave={save} saving={saving} />
      </KeyboardAvoidingView>
    </View>
  );
};

export default MaintenanceReminderFormScreen;
