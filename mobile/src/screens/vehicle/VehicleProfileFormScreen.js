import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { kmProblem, VEHICLE_FUEL_TYPES, VEHICLE_TYPES, VEHICLE_YEAR_RANGE, isNetworkError, saveVehicleProfile, userFacingError } from '@tobeatraveller/shared';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';
import VehicleTypeIcon from '../../components/VehicleTypeIcon';
import SaveBar from '../../components/SaveBar';
import { Field, FormHeader, formStyles as styles, textOf, wholeNumberOrNull } from './vehicleFormParts';
import { THEME } from '../../utils/styles';

const VehicleProfileFormScreen = ({ navigation, route }) => {
  const { t } = useTranslation();
  const v = (key) => t(`vehicle.${key}`);
  const vehicle = route.params?.vehicle ?? null;
  const [fields, setFields] = useState({
    name: textOf(vehicle?.name), vehicleType: vehicle?.vehicleType ?? null, make: textOf(vehicle?.make), model: textOf(vehicle?.model),
    year: textOf(vehicle?.year), fuelType: vehicle?.fuelType ?? null, odometerKm: textOf(vehicle?.odometerKm),
  });
  const [invalid, setInvalid] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const leaveWithoutAsking = useDiscardGuard(navigation, isDirty);

  const set = (key) => (value) => { setFields((current) => ({ ...current, [key]: value })); setInvalid(null); setIsDirty(true); };

  const save = async () => {
    const year = wholeNumberOrNull(fields.year);
    const odometerKm = wholeNumberOrNull(fields.odometerKm);
    if (Number.isNaN(year) || (year != null && (year < VEHICLE_YEAR_RANGE.min || year > VEHICLE_YEAR_RANGE.max))) {
      return setInvalid({ key: 'year', message: t('validation.yearRange', VEHICLE_YEAR_RANGE) });
    }
    const odometerProblem = kmProblem(odometerKm);
    if (odometerProblem) return setInvalid({ key: 'odometerKm', message: t(odometerProblem) });
    setSaving(true);
    setSubmitError(null);
    try {
      await saveVehicleProfile({
        name: fields.name.trim() || null, vehicleType: fields.vehicleType, make: fields.make.trim() || null, model: fields.model.trim() || null,
        year, fuelType: fields.fuelType, odometerKm,
      });
      leaveWithoutAsking();
      navigation.goBack();
    } catch (err) {
      setSubmitError(isNetworkError(err) ? v('needsConnection') : userFacingError(t, err, v('saveError')));
    } finally {
      setSaving(false);
    }
  };

  const input = (key, { keyboardType, placeholder } = {}) => (
    <>
    <TextInput
      style={[styles.input, invalid?.key === key && styles.inputInvalid]}
      value={fields[key]}
      onChangeText={set(key)}
      keyboardType={keyboardType}
      placeholder={placeholder}
      placeholderTextColor={THEME.secondary}
      accessibilityLabel={v(key === 'odometerKm' ? 'odometer' : key)}
    />
    {invalid?.key === key && <Text style={styles.error} accessibilityRole="alert">{invalid.message}</Text>}
    </>
  );

  return (
    <View style={styles.container}>
      <FormHeader title={v('profileTitle')} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Field label={v('name')}>{input('name', { placeholder: v('namePlaceholder') })}</Field>
            <Field label={v('typeLabel')}>
              <View style={styles.chips}>
                {VEHICLE_TYPES.map((type) => {
                  const selected = fields.vehicleType === type;
                  return (
                    <TouchableOpacity
                      key={type}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() => set('vehicleType')(selected ? null : type)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <VehicleTypeIcon type={type} color={selected ? '#fff' : THEME.paragraph} />
                      <Text style={[styles.chipLabel, selected && styles.chipLabelActive]}>{t(`vehicle.types.${type}`)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Field>
            <View style={styles.row}>
              <Field label={v('make')} style={{ flex: 1 }}>{input('make')}</Field>
              <Field label={v('model')} style={{ flex: 1 }}>{input('model')}</Field>
            </View>
            <Field label={v('year')}>{input('year', { keyboardType: 'number-pad' })}</Field>
            <Field label={v('fuelType')}>
              <View style={styles.chips}>
                {VEHICLE_FUEL_TYPES.map((fuel) => {
                  const selected = fields.fuelType === fuel;
                  return (
                    <TouchableOpacity
                      key={fuel}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() => set('fuelType')(selected ? null : fuel)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <Text style={[styles.chipLabel, selected && styles.chipLabelActive]}>{t(`vehicle.fuel.${fuel}`)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Field>
            <Field label={v('odometer')} hint={v('currentKmHint')}>{input('odometerKm', { keyboardType: 'number-pad' })}</Field>
            {submitError && <Text style={styles.error} accessibilityRole="alert">{submitError}</Text>}
          </View>
        </ScrollView>
        <SaveBar onSave={save} saving={saving} />
      </KeyboardAvoidingView>
    </View>
  );
};

export default VehicleProfileFormScreen;
