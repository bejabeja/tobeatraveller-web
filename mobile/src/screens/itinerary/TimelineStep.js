import { Ionicons } from '@expo/vector-icons';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { placeDirectionsUrl } from '@tobeatraveller/shared';
import { getStepConfig } from '../../utils/stepConfig';
import { COLORS } from '../../utils/styles';

const TimelineStep = ({ place, isLast }) => {
  const { t } = useTranslation();
  const cfg = getStepConfig(place.category);
  const dimColor = cfg.color + '25';
  const directionsUrl = placeDirectionsUrl(place);
  return (
    <View style={tl.row}>
      <View style={tl.col}>
        <View style={[tl.dot, { backgroundColor: cfg.color }]}>
          <Ionicons name={cfg.icon} size={13} color="#fff" />
        </View>
        {!isLast && <View style={tl.connector} />}
      </View>
      <View style={[tl.content, isLast && tl.contentLast]}>
        <View style={[tl.badge, { backgroundColor: dimColor }]}>
          <Text style={[tl.badgeText, { color: cfg.color }]}>{t(`placeCategories.${cfg.key}`).toUpperCase()}</Text>
        </View>
        <Text style={tl.name}>{place.name}</Text>
        {place.description ? <Text style={tl.desc}>{place.description}</Text> : null}
        {place.address ? (
          <View style={tl.addressRow}>
            <Ionicons name="location-outline" size={11} color="#9CA3AF" />
            <Text style={tl.address}>{place.address}</Text>
          </View>
        ) : null}
        {directionsUrl ? (
          <TouchableOpacity
            style={tl.directions}
            onPress={() => Linking.openURL(directionsUrl)}
            accessibilityRole="link"
            accessibilityLabel={t('itinerary.directions')}
          >
            <Ionicons name="navigate-outline" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const tl = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  col: { width: 28, alignItems: 'center' },
  dot: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  connector: { width: 2, flex: 1, minHeight: 12, backgroundColor: '#E5E7EB', marginVertical: 3 },
  content: { flex: 1, paddingBottom: 20, paddingTop: 1, paddingRight: 36 },
  contentLast: { paddingBottom: 4 },
  badge: {
    alignSelf: 'flex-start', borderRadius: 6,
    paddingVertical: 2, paddingHorizontal: 7, marginBottom: 5,
  },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  name: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 4, lineHeight: 20 },
  desc: { fontSize: 13, color: '#6b7280', lineHeight: 19, marginBottom: 2 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  address: { fontSize: 12, color: '#6b7280' },
  directions: {
    position: 'absolute', top: 0, right: 0, width: 36, height: 36,
    alignItems: 'center', justifyContent: 'center',
  },
});

export default TimelineStep;
