import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { placeName, reverseGeocode, searchDestinations } from '@tobeatraveller/shared';
import { UseCurrentLocationButton } from '../../components/UseCurrentLocationButton';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { GEOAPIFY_KEY } from '../../utils/config';
import { COLORS, RADIUS, shadow, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { Field, s } from './ItineraryFormShared';

const SEARCH_DELAY_MS = 400;
const SEARCH_MIN_LENGTH = 2;

// Where the trip goes, or one of its stops with its own `label`: always one of the places found: `value` is null while something else is typed.
export const DestinationField = ({ value, onChange, error, label, placeholder }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState(placeName(value));
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const timer = useRef(null);
  const { getCurrentLocation, getLocationIfPermitted, loading: locating } = useCurrentLocation();

  // A draft or the trip being edited brings its destination after the field is there.
  useEffect(() => {
    if (value) setQuery(placeName(value));
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const search = (text) => {
    setQuery(text);
    if (value && text !== placeName(value)) onChange(null);
    clearTimeout(timer.current);
    if (text.length < SEARCH_MIN_LENGTH) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      if (!GEOAPIFY_KEY) return;
      setSearching(true);
      try {
        const bias = await getLocationIfPermitted();
        setResults(await searchDestinations(text, { apiKey: GEOAPIFY_KEY, bias }));
      } catch { setResults([]); }
      finally { setSearching(false); }
    }, SEARCH_DELAY_MS);
  };

  const choose = (destination) => {
    setResults([]);
    onChange(destination);
  };

  const chooseCurrentLocation = async () => {
    let coordinates;
    try {
      coordinates = await getCurrentLocation();
    } catch {
      Alert.alert(t('common.locationPermissionDeniedToast'));
      return;
    }
    try {
      const place = await reverseGeocode({ ...coordinates, apiKey: GEOAPIFY_KEY });
      if (place) choose(place);
      else Alert.alert(t('common.locationErrorToast'));
    } catch {
      Alert.alert(t('common.locationErrorToast'));
    }
  };

  return (
    <Field label={label ?? t('itineraryForm.destinationLabel')} error={error}>
      <View style={styles.inputRow}>
        <TextInput
          style={[s.input, styles.input, error && s.inputError]}
          value={query}
          onChangeText={search}
          placeholder={placeholder ?? t('createItinerary.destinationPlaceholder')}
          accessibilityLabel={label ?? t('itineraryForm.destinationLabel')}
          placeholderTextColor={THEME.secondary}
        />
        {searching && <ActivityIndicator size="small" color={COLORS.accent} style={styles.spinner} />}
      </View>
      {results.length > 0 && (
        <View style={styles.results}>
          {results.map((result, position) => (
            <TouchableOpacity
              key={`${result.label}-${position}`}
              style={[styles.result, position > 0 && styles.resultAfter]}
              onPress={() => choose(result)}
              accessibilityRole="button"
            >
              <Text style={styles.resultName}>{placeName(result)}</Text>
              <Text style={styles.resultLabel} numberOfLines={1}>{result.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      <UseCurrentLocationButton onPress={chooseCurrentLocation} loading={locating} />
    </Field>
  );
};

const styles = StyleSheet.create({
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1 },
  spinner: { position: 'absolute', right: 14 },
  results: {
    marginTop: 4, borderRadius: RADIUS.control, borderWidth: 1, borderColor: THEME.line,
    backgroundColor: THEME.surface, ...shadow(4, 0.1, 12, 4),
  },
  result: { minHeight: TOUCH_SIZE, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 14 },
  resultAfter: { borderTopWidth: 1, borderTopColor: THEME.line },
  resultName: { fontSize: TEXT.body, fontWeight: '600', color: THEME.text },
  resultLabel: { marginTop: 1, fontSize: TEXT.small, color: THEME.secondary },
});
