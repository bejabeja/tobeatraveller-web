import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { dayLeg, formatNumber, tripDays } from '@tobeatraveller/shared';
import AppButton from '../../components/AppButton';
import { COLORS, RADIUS, TEXT, THEME } from '../../utils/styles';

const MARK_SIZE = 28;

const asPlace = (stop) => ({ ...stop, latitude: stop.lat, longitude: stop.lon });

// The days of a route being made, as the web shows its proposal.
const RouteStops = ({ stops, onOpenStop }) => {
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.days}>
      {tripDays(stops.map(asPlace)).map((tripDay) => (
        <View key={tripDay.day}>
          <Text style={styles.leg} accessibilityRole="header">
            <Text style={styles.number}>{t('itinerary.dayHeader', { n: tripDay.day }).toUpperCase()}</Text>{'  '}{dayLeg(tripDay)}
          </Text>
          {tripDay.km !== null && <Text style={styles.km}>{t('itinerary.aboutKm', { km: formatNumber(tripDay.km, i18n.language) })}</Text>}
          <View style={styles.card}>
            {tripDay.stops.map((stop, position) => {
              const { place, index } = stop;
              const isNight = stop === tripDay.night;
              return (
                <View key={place._key} style={[styles.stop, position > 0 && styles.stopAfter]}>
                  <View style={[styles.mark, isNight && styles.markNight]}>
                    {isNight
                      ? <Ionicons name="moon-outline" size={14} color="#fff" accessibilityLabel={t('itinerary.sleep')} />
                      : <Text style={styles.markText}>{position + 1}</Text>}
                  </View>
                  <View style={styles.body}>
                    <Text style={styles.name}>{place.name}</Text>
                    {!!place.description && <Text style={styles.text} numberOfLines={3}>{place.description}</Text>}
                    {!!place.personalNote && <Text style={[styles.text, styles.note]} numberOfLines={2}>{place.personalNote}</Text>}
                    <AppButton
                      kind="link"
                      label={t('planTrip.change')}
                      accessibilityLabel={t('planTrip.changePlace', { place: place.name })}
                      onPress={() => onOpenStop(stops[index])}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  days: { gap: 20 },
  leg: { fontSize: TEXT.subsection, lineHeight: 28, fontWeight: '700', color: THEME.text },
  number: { fontSize: TEXT.label, fontWeight: '700', color: COLORS.accent },
  km: { fontSize: TEXT.small, color: THEME.secondary },
  card: { marginTop: 8, paddingHorizontal: 12, borderRadius: RADIUS.card, backgroundColor: THEME.surface },
  stop: { flexDirection: 'row', gap: 12, paddingTop: 12 },
  stopAfter: { borderTopWidth: 1, borderTopColor: THEME.line },
  mark: {
    width: MARK_SIZE, height: MARK_SIZE, borderRadius: MARK_SIZE / 2, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: COLORS.accent,
  },
  markNight: { backgroundColor: COLORS.accent },
  markText: { fontSize: TEXT.label, fontWeight: '700', color: COLORS.accent },
  body: { flex: 1 },
  name: { fontSize: TEXT.body, lineHeight: 22, fontWeight: '600', color: THEME.text },
  text: { fontSize: TEXT.small, lineHeight: 21, color: THEME.paragraph },
  note: { marginTop: 2, fontStyle: 'italic' },
});

export default RouteStops;
