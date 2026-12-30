import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatBudgetAmount, formatNumber, tripDays, tripTotalKm } from '@tobeatraveller/shared';
import { RADIUS, TEXT, THEME } from '../../utils/styles';

// The key figures of a trip in one strip.
const TripSummary = ({ itinerary }) => {
  const { t, i18n } = useTranslation();
  const hasBudget = itinerary.budget !== null && itinerary.budget !== undefined && itinerary.budget !== '';
  const budget = parseFloat(itinerary.budget);
  const totalKm = tripTotalKm(tripDays(itinerary.places));

  const figures = [
    { key: 'summaryDays', value: itinerary.tripTotalDays },
    totalKm && { key: 'distance', value: t('itinerary.kmShort', { km: formatNumber(totalKm, i18n.language) }) },
    hasBudget && { key: 'summarySpending', value: isNaN(budget) ? itinerary.budget : formatBudgetAmount(budget, itinerary.currency, i18n.language) },
    { key: 'travelers', value: itinerary.numberOfPeople },
  ].filter(Boolean);

  return (
    <View style={styles.strip}>
      {figures.map(({ key, value }, position) => (
        <View key={key} style={[styles.figure, position > 0 && styles.figureAfter]} accessible>
          <Text style={styles.label} numberOfLines={1}>{t(`itinerary.${key}`)}</Text>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 14, paddingHorizontal: 12, borderRadius: RADIUS.card, backgroundColor: THEME.surface,
  },
  figure: { flexGrow: 1, flexShrink: 1 },
  figureAfter: { borderLeftWidth: 1, borderLeftColor: THEME.line, paddingLeft: 12 },
  label: { fontSize: TEXT.label, color: THEME.secondary },
  value: { marginTop: 2, fontSize: TEXT.card, fontWeight: '700', color: THEME.text },
});

export default TripSummary;
