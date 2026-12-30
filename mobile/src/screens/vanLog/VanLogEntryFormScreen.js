import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  localCalendarDay, removeVanLogReceiptPhoto, reverseGeocode, searchDestinations, selectMyItineraries,
  translateValidationMessage, tripsToLinkTo, uploadVanLogReceiptPhoto, vanLogCategories, vanLogCommonCurrencies, vanLogEntrySchema,
  decimalPlaceholder, vanLogEntryToFormValues,
  placeName,
} from '@tobeatraveller/shared';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, FIELD_BOX, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { GEOAPIFY_KEY } from '../../utils/config';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';
import DateField from '../../components/DateField';
import { UseCurrentLocationButton } from '../../components/UseCurrentLocationButton';
import { newEntityId, runOrQueue } from '../../offline/outbox';
import { CHANGE_KINDS, COLLECTIONS } from '@tobeatraveller/shared';
import SaveBar from '../../components/SaveBar';
import { Field } from '../itinerary/ItineraryFormShared';
import { expenseIcon } from '../../utils/contentIcons';

const AMOUNT_DECIMALS = 2;
const PRICE_PER_LITER_DECIMALS = 3;


// The API returns location with flat lat/lon; the form works with nested coordinates internally.
const normalizeLocation = (location) => location?.name
  ? { name: location.name, country: location.country || '', label: location.label || location.name,
      coordinates: { lat: Number(location.lat) || 0, lon: Number(location.lon) || 0 } }
  : null;

const receiptFileFromAsset = (asset) => {
  const filename = asset.uri.split('/').pop();
  const extension = filename.split('.').pop().toLowerCase();
  return { uri: asset.uri, name: filename, type: extension === 'png' ? 'image/png' : 'image/jpeg' };
};

const VanLogEntryFormScreen = ({ navigation, route }) => {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const entry = route.params?.entry ?? null;
  const isEditing = !!entry;
  const trips = tripsToLinkTo(useSelector(selectMyItineraries), localCalendarDay());
  const initialReceiptPhotoUrl = entry?.receiptPhotoUrl ?? null;

  // With the decimal mark of their language, as they would type it.
  const [stored] = useState(() => vanLogEntryToFormValues(entry, i18n.language));
  const [category, setCategory] = useState(entry?.category ?? 'fuel');
  const [title, setTitle] = useState(entry?.title ?? '');
  const [amount, setAmount] = useState(stored.amount);
  const [currency, setCurrency] = useState(entry?.currency ?? 'EUR');
  // A chip picker of common currencies instead of free text: a typo like
  // "EURO" silently creates its own bucket in the by-currency stats/filter
  // (both key off the exact string), so this keeps values reliable while
  // still allowing any code via the "Other" escape hatch, since van-life
  // crosses into currencies well outside this preset list.
  const [customCurrency, setCustomCurrency] = useState(
    Boolean(entry?.currency) && !vanLogCommonCurrencies.includes(entry.currency)
  );
  const [pricePerLiter, setPricePerLiter] = useState(stored.pricePerLiter);
  const [odometerKm, setOdometerKm] = useState(entry?.odometerKm != null ? String(entry.odometerKm) : '');
  const [entryDate, setEntryDate] = useState(entry?.entryDate ? entry.entryDate.slice(0, 10) : localCalendarDay());
  const [location, setLocation] = useState(() => normalizeLocation(entry?.location));
  const [locationQuery, setLocationQuery] = useState(placeName(entry?.location));
  const [locationResults, setLocationResults] = useState([]);
  const [locationSearching, setLocationSearching] = useState(false);
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [itineraryId, setItineraryId] = useState(entry?.itineraryId ?? entry?.itinerary?.id ?? null);
  // Either the URL already stored, a freshly picked file (not uploaded yet),
  // or null: uploading happens after the entry is saved.
  const [receiptPhoto, setReceiptPhoto] = useState(initialReceiptPhotoUrl);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const leaveWithoutAsking = useDiscardGuard(navigation, isDirty);

  const searchTimer = useRef(null);
  const { getCurrentLocation, getLocationIfPermitted, loading: locating } = useCurrentLocation();

  // The guard asks if there are unsaved changes, so going back is just going back.
  const handleBack = () => navigation.goBack();

  const searchLocation = (text) => {
    setLocationQuery(text);
    setIsDirty(true);
    if (location && text !== placeName(location)) setLocation(null);
    if (!text || text.length < 2) { setLocationResults([]); return; }
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      if (!GEOAPIFY_KEY) return;
      setLocationSearching(true);
      try {
        const bias = await getLocationIfPermitted();
        setLocationResults(await searchDestinations(text, { apiKey: GEOAPIFY_KEY, bias }));
      } catch { setLocationResults([]); }
      finally { setLocationSearching(false); }
    }, 400);
  };

  const selectLocation = (loc) => {
    setLocation(loc);
    setLocationQuery(placeName(loc));
    setLocationResults([]);
    setIsDirty(true);
  };

  const clearLocation = () => {
    setLocation(null);
    setLocationQuery('');
    setLocationResults([]);
    setIsDirty(true);
  };

  const handleUseCurrentLocation = async () => {
    let coords;
    try {
      coords = await getCurrentLocation();
    } catch {
      Alert.alert(t('common.locationPermissionDeniedToast'));
      return;
    }
    try {
      const place = await reverseGeocode({ ...coords, apiKey: GEOAPIFY_KEY });
      if (place) selectLocation(place);
      else Alert.alert(t('common.locationErrorToast'));
    } catch {
      Alert.alert(t('common.locationErrorToast'));
    }
  };

  const pickReceiptPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('editProfile.permissionNeeded'), t('editProfile.permissionNeededDesc'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets?.[0]) return;
    setReceiptPhoto(receiptFileFromAsset(result.assets[0]));
    setIsDirty(true);
  };

  const removeReceiptPhoto = () => {
    setReceiptPhoto(null);
    setIsDirty(true);
  };

  // The photo is a separate request that can't wait in the offline queue (the
  // picked file may be gone by the time the connection is back), and it needs
  // the entry to exist on the server, so it only goes up when the entry
  // itself was saved straight away.
  const syncReceiptPhoto = async (savedEntryId, entryQueued) => {
    const isNewFile = receiptPhoto !== null && typeof receiptPhoto === 'object';
    const wasRemoved = receiptPhoto === null && initialReceiptPhotoUrl !== null;
    if (!isNewFile && !wasRemoved) return;
    if (entryQueued) {
      Alert.alert(t('vanLog.receiptPhotoNeedsConnection'));
      return;
    }
    try {
      if (isNewFile) await uploadVanLogReceiptPhoto(savedEntryId, receiptPhoto);
      else await removeVanLogReceiptPhoto(savedEntryId);
    } catch {
      Alert.alert(t('vanLog.receiptPhotoUploadError'));
    }
  };

  const handleSave = async () => {
    const parsed = vanLogEntrySchema.safeParse({
      category,
      title,
      amount,
      currency,
      pricePerLiter: category === 'fuel' ? pricePerLiter : '',
      odometerKm: category === 'fuel' ? odometerKm : '',
      entryDate,
      location: location
        ? { name: location.name, country: location.country, label: location.label, coordinates: location.coordinates }
        : undefined,
      notes,
    });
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
      category: data.category,
      title: data.title || null,
      amount: data.amount,
      currency: data.currency || null,
      pricePerLiter: data.pricePerLiter,
      odometerKm: data.odometerKm,
      location: location
        ? {
            name: location.name,
            country: location.country || null,
            label: location.label || location.name,
            lat: location.coordinates?.lat ?? null,
            lon: location.coordinates?.lon ?? null,
          }
        : null,
      notes: data.notes || null,
      entryDate: data.entryDate,
      itineraryId,
    };
    const entityId = isEditing ? entry.id : newEntityId();
    try {
      const { queued } = await runOrQueue({
        collection: COLLECTIONS.VAN_LOG,
        kind: isEditing ? CHANGE_KINDS.UPDATE : CHANGE_KINDS.CREATE,
        entityId,
        payload: isEditing ? payload : { ...payload, id: entityId },
        label: payload.title || t(`vanLog.category.${payload.category}`),
      });
      await syncReceiptPhoto(entityId, queued);
      leaveWithoutAsking();
      navigation.goBack();
    } catch (err) {
      setSubmitError(err?.message || t('vanLog.saveError'));
    } finally {
      setSaving(false);
    }
  };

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
        <Text style={styles.headerTitle}>{isEditing ? t('vanLog.editEntry') : t('vanLog.addEntry')}</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <Field label={t('vanLog.amountLabel')} error={errors.amount}>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={v => { setAmount(v); setErrors(e => ({ ...e, amount: null })); setIsDirty(true); }}
                placeholder={decimalPlaceholder(i18n.language, AMOUNT_DECIMALS)}
                placeholderTextColor={THEME.secondary}
                keyboardType="decimal-pad"
                autoFocus={!entry}
              />
            </Field>

            <Field label={t('vanLog.currencyLabel')} error={errors.currency}>
              {customCurrency ? (
                <View style={styles.currencyCustomRow}>
                  <TextInput
                    style={[styles.input, styles.currencyCustomInput]}
                    value={currency}
                    onChangeText={v => { setCurrency(v.toUpperCase()); setErrors(e => ({ ...e, currency: null })); setIsDirty(true); }}
                    autoCapitalize="characters"
                    maxLength={3}
                    placeholder="XXX"
                    placeholderTextColor={THEME.secondary}
                  />
                  <TouchableOpacity
                    onPress={() => {
                      setCustomCurrency(false);
                      setCurrency(vanLogCommonCurrencies[0]);
                      setErrors(e => ({ ...e, currency: null }));
                      setIsDirty(true);
                    }}
                  >
                    <Text style={styles.currencyBackText}>{t('vanLog.chooseFromList')}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                  {vanLogCommonCurrencies.map(c => (
                    <TouchableOpacity
                      key={c}
                      style={[styles.chip, currency === c && styles.chipActive]}
                      onPress={() => { setCurrency(c); setErrors(e => ({ ...e, currency: null })); setIsDirty(true); }}
                    >
                      <Text style={[styles.chipLabel, currency === c && styles.chipLabelActive]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={styles.chip}
                    onPress={() => { setCustomCurrency(true); setCurrency(''); setIsDirty(true); }}
                  >
                    <Text style={styles.chipLabel}>{t('vanLog.otherCurrency')}</Text>
                  </TouchableOpacity>
                </ScrollView>
              )}
            </Field>

            <Field label={t('vanLog.categoryLabel')} error={errors.category}>
              <View style={styles.categoryChips}>
                {vanLogCategories.map(cat => (
                  <TouchableOpacity
                    key={cat.value}
                    style={[styles.chip, category === cat.value && styles.chipActive]}
                    onPress={() => { setCategory(cat.value); setErrors(e => ({ ...e, category: null })); setIsDirty(true); }}
                  >
                    <MaterialCommunityIcons name={expenseIcon(cat.value)} size={18} color={category === cat.value ? '#fff' : THEME.paragraph} />
                    <Text style={[styles.chipLabel, category === cat.value && styles.chipLabelActive]}>
                      {t(`vanLog.category.${cat.value}`, cat.label)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Field>

            <Field label={t('vanLog.titleLabel')} error={errors.title}>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={v => { setTitle(v); setErrors(e => ({ ...e, title: null })); setIsDirty(true); }}
                placeholder={t('vanLog.titlePlaceholder')}
                placeholderTextColor={THEME.secondary}
                maxLength={255}
              />
            </Field>

            {category === 'fuel' && (
              <Field label={t('vanLog.pricePerLiterLabel')} error={errors.pricePerLiter}>
                <TextInput
                  style={styles.input}
                  value={pricePerLiter}
                  onChangeText={v => { setPricePerLiter(v); setErrors(e => ({ ...e, pricePerLiter: null })); setIsDirty(true); }}
                  placeholder={decimalPlaceholder(i18n.language, PRICE_PER_LITER_DECIMALS)}
                  placeholderTextColor={THEME.secondary}
                  keyboardType="decimal-pad"
                />
              </Field>
            )}

            {category === 'fuel' && (
              <Field label={t('vanLog.odometerLabel')} error={errors.odometerKm}>
                <TextInput
                  style={styles.input}
                  value={odometerKm}
                  onChangeText={v => { setOdometerKm(v); setErrors(e => ({ ...e, odometerKm: null })); setIsDirty(true); }}
                  placeholderTextColor={THEME.secondary}
                  keyboardType="number-pad"
                  accessibilityLabel={t('vanLog.odometerLabel')}
                />
                <Text style={styles.fieldHint}>{t('vanLog.odometerHint')}</Text>
              </Field>
            )}

            <Field label={t('vanLog.dateLabel')} error={errors.entryDate}>
              <DateField
                style={styles.input}
                value={entryDate}
                onChange={v => { setEntryDate(v); setErrors(e => ({ ...e, entryDate: null })); setIsDirty(true); }}
                accessibilityLabel={t('vanLog.dateLabel')}
              />
            </Field>

            {trips.length > 0 && (
              <Field label={t('vanLog.tripLabel')}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                  {[{ id: null, title: t('vanLog.noTrip') }, ...trips].map(trip => (
                    <TouchableOpacity
                      key={trip.id ?? 'none'}
                      style={[styles.chip, itineraryId === trip.id && styles.chipActive]}
                      onPress={() => { setItineraryId(trip.id); setIsDirty(true); }}
                    >
                      <Text style={[styles.chipLabel, itineraryId === trip.id && styles.chipLabelActive]} numberOfLines={1}>
                        {trip.title}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </Field>
            )}

            <Field label={t('vanLog.locationLabel')} error={errors.location}>
              <View style={styles.locationInputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }, location && styles.inputConfirmed]}
                  value={locationQuery}
                  onChangeText={searchLocation}
                  placeholder={t('vanLog.locationPlaceholder')}
                  placeholderTextColor={THEME.secondary}
                />
                {locationSearching && <ActivityIndicator size="small" color={COLORS.accent} style={styles.locationSpinner} />}
                {!locationSearching && locationQuery.length > 0 && (
                  <TouchableOpacity onPress={clearLocation} style={styles.locationClear}>
                    <Ionicons name="close" size={18} color={THEME.secondary} />
                  </TouchableOpacity>
                )}
              </View>
              {locationResults.length > 0 && (
                <View style={styles.locationResults}>
                  {locationResults.map((r, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.locationResult, i < locationResults.length - 1 && styles.locationResultBorder]}
                      onPress={() => selectLocation(r)}
                    >
                      <Text style={styles.locationResultName}>{placeName(r)}</Text>
                      <Text style={styles.locationResultLabel} numberOfLines={1}>{r.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <UseCurrentLocationButton onPress={handleUseCurrentLocation} loading={locating} />
            </Field>

            <Field label={t('vanLog.receiptPhotoLabel')}>
              {receiptPhoto ? (
                <View style={styles.receiptPreview}>
                  <Image
                    source={{ uri: typeof receiptPhoto === 'string' ? receiptPhoto : receiptPhoto.uri }}
                    style={styles.receiptImage}
                    resizeMode="cover"
                  />
                  <TouchableOpacity
                    style={styles.receiptRemove}
                    onPress={removeReceiptPhoto}
                    accessibilityLabel={t('vanLog.removeReceiptPhoto')}
                  >
                    <Ionicons name="close" size={18} color={THEME.secondary} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.receiptAdd} onPress={pickReceiptPhoto}>
                  <Ionicons name="camera-outline" size={20} color={COLORS.accent} />
                  <Text style={styles.receiptAddText}>{t('vanLog.addReceiptPhoto')}</Text>
                </TouchableOpacity>
              )}
            </Field>

            <Field label={t('vanLog.notesLabel')} error={errors.notes} hint={`${notes.length}/1000`} hintWarn={notes.length > 900}>
              <TextInput
                style={[styles.input, styles.textarea]}
                value={notes}
                onChangeText={v => { setNotes(v); setErrors(e => ({ ...e, notes: null })); setIsDirty(true); }}
                multiline
                maxLength={1000}
              />
            </Field>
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
  fieldHint: { fontSize: TEXT.small, color: THEME.secondary, marginTop: 6 },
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

  currencyCustomRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  currencyCustomInput: { flex: 1 },
  currencyBackText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },

  categoryChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chips: { gap: 8, paddingVertical: 2 },
  chip: CHIP,
  chipActive: CHIP_ON,
  chipLabel: CHIP_TEXT,
  chipLabelActive: CHIP_TEXT_ON,

  input: FIELD_BOX,
  inputConfirmed: { borderColor: COLORS.accent, backgroundColor: THEME.accentLight },
  textarea: { minHeight: 90, textAlignVertical: 'top' },

  locationInputRow: { flexDirection: 'row', alignItems: 'center' },
  locationSpinner: { position: 'absolute', right: 12 },
  locationClear: { position: 'absolute', right: 10, padding: 4 },
  locationResults: {
    marginTop: 6, borderWidth: 1, borderColor: THEME.line, borderRadius: RADIUS.control,
    backgroundColor: THEME.surface, overflow: 'hidden',
  },
  locationResult: { paddingVertical: 10, paddingHorizontal: 12 },
  locationResultBorder: { borderBottomWidth: 1, borderBottomColor: THEME.line },
  locationResultName: { fontSize: TEXT.small, color: THEME.text, fontWeight: '600' },
  locationResultLabel: { fontSize: TEXT.label, color: THEME.secondary, marginTop: 1 },

  receiptAdd: {
    borderWidth: 1.5, borderColor: THEME.control, borderStyle: 'dashed', borderRadius: RADIUS.control,
    paddingVertical: 14, alignItems: 'center', backgroundColor: THEME.surfaceMuted,
  },
  receiptAddText: { fontSize: TEXT.small, fontWeight: '600', color: THEME.secondary },
  receiptPreview: { height: 160, borderRadius: RADIUS.control, overflow: 'hidden', backgroundColor: THEME.surfaceMuted },
  receiptImage: { width: '100%', height: '100%' },
  receiptRemove: {
    position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: RADIUS.card,
    backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center',
  },

  errorBanner: {
    backgroundColor: THEME.errorLight, borderRadius: RADIUS.control, padding: 12,
    borderWidth: 1, borderColor: THEME.error,
  },
  errorBannerText: { color: THEME.error, fontSize: TEXT.small },
});

export default VanLogEntryFormScreen;
