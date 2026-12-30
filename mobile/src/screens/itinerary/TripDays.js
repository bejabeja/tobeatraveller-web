import { Ionicons } from '@expo/vector-icons';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { dayLeg, formatNumber, placeDirectionsUrl, tripDays } from '@tobeatraveller/shared';
import AppButton from '../../components/AppButton';
import { COLORS, RADIUS, TEXT, THEME } from '../../utils/styles';
import { styles } from './itineraryScreenStyles';

// `onChangeStop` is for its owner; nobody else has one.
const TripDays = ({ places, onChangeStop }) => {
  const { t } = useTranslation();
  const days = tripDays(places);
  const isOneDay = days.length === 1;

  return (
    <View>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {isOneDay ? `${t('itinerary.places')} (${places.length})` : t('itinerary.dayByDay')}
      </Text>
      <View style={dayStyles.days}>
        {days.map((tripDay) => (
          <View key={tripDay.day}>
            {!isOneDay && <DayTitle tripDay={tripDay} />}
            <View style={dayStyles.stops}>
              {tripDay.stops.map((stop, position) => (
                <Stop key={stop.index} place={stop.place} number={position + 1} isNight={stop === tripDay.night} onChange={onChangeStop} />
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const DayTitle = ({ tripDay }) => {
  const { t, i18n } = useTranslation();
  const { day, stops, night, km } = tripDay;
  const facts = [
    km !== null && t('itinerary.aboutKm', { km: formatNumber(km, i18n.language) }),
    t('itinerary.stopCount', { count: stops.length }),
    night && t('itinerary.sleepAt', { place: night.place.name }),
  ].filter(Boolean).join(' · ');

  return (
    <View style={dayStyles.heading}>
      <Text style={dayStyles.leg} accessibilityRole="header">
        <Text style={dayStyles.number}>{t('itinerary.dayHeader', { n: day }).toUpperCase()}</Text>{'  '}{dayLeg(tripDay)}
      </Text>
      <Text style={dayStyles.facts}>{facts}</Text>
    </View>
  );
};

const Stop = ({ place, number, isNight, onChange }) => {
  const { t } = useTranslation();
  const directionsUrl = placeDirectionsUrl(place);

  return (
    <View style={[dayStyles.stop, isNight && dayStyles.stopNight]}>
      <View style={[dayStyles.circle, isNight && dayStyles.circleNight]}>
        {isNight
          ? <Ionicons name="moon-outline" size={14} color="#fff" />
          : <Text style={dayStyles.circleText}>{number}</Text>}
      </View>
      <View style={dayStyles.stopBody}>
        {isNight && <Text style={dayStyles.nightLabel}>{t('itinerary.sleep').toUpperCase()}</Text>}
        <Text style={dayStyles.name}>{place.name}</Text>
        {!!place.description && <Text style={dayStyles.description}>{place.description}</Text>}
        {!!place.address && <Text style={dayStyles.address}>{place.address}</Text>}
        <View style={dayStyles.links}>
          {directionsUrl && (
            <AppButton
              kind="link"
              label={t('itinerary.directions')}
              accessibilityLabel={`${t('itinerary.directions')}: ${place.name}`}
              onPress={() => Linking.openURL(directionsUrl)}
            />
          )}
          {onChange && (
            <AppButton
              kind="link"
              label={t('itinerary.changeStop')}
              accessibilityLabel={`${t('itinerary.changeStop')}: ${place.name}`}
              onPress={onChange}
            />
          )}
        </View>
      </View>
    </View>
  );
};

const dayStyles = StyleSheet.create({
  days: { gap: 28 },
  heading: { marginBottom: 12 },
  number: { fontSize: TEXT.label, fontWeight: '700', color: COLORS.accent },
  leg: { fontSize: TEXT.subsection, lineHeight: 26, fontWeight: '700', color: THEME.text },
  facts: { marginTop: 2, fontSize: TEXT.small, lineHeight: 21, color: THEME.secondary },
  stops: { gap: 8 },
  stop: { flexDirection: 'row', gap: 12, padding: 12, paddingBottom: 4, borderRadius: RADIUS.card, backgroundColor: THEME.surface },
  stopNight: { backgroundColor: THEME.accentLight },
  circle: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  circleNight: { backgroundColor: COLORS.accent },
  circleText: { fontSize: TEXT.label, fontWeight: '700', color: COLORS.accent },
  stopBody: { flex: 1, paddingTop: 3 },
  nightLabel: { marginBottom: 2, fontSize: TEXT.label, fontWeight: '600', color: COLORS.accent },
  name: { fontSize: TEXT.body, lineHeight: 21, fontWeight: '600', color: THEME.text },
  description: { marginTop: 2, fontSize: TEXT.small, lineHeight: 21, color: THEME.paragraph },
  address: { marginTop: 2, fontSize: TEXT.small, color: THEME.secondary },
  links: { flexDirection: 'row', gap: 24, minHeight: 8 },
});

export default TripDays;
