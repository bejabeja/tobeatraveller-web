import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import AppButton from './AppButton';
import { RADIUS, TEXT, THEME } from '../utils/styles';

// Right after creating a trip, the best moment to show it: whoever just made
// it is the one most likely to send it to someone.
const PublishedNotice = ({ isPublic, hasPlaces, isPublishing, onShare, onPublish, onAddPlaces, onDismiss }) => {
  const { t } = useTranslation();
  // A trip without places would show empty in Explore, and the API turns it down: the way on is to add them first.
  const needsPlaces = !isPublic && !hasPlaces;
  const textKey = isPublic
    ? 'itinerary.publishedText'
    : needsPlaces ? 'itinerary.createdEmptyText' : 'itinerary.createdPrivatePublishText';
  const primary = isPublic
    ? { labelKey: 'itinerary.publishedShare', onPress: onShare }
    : needsPlaces
      ? { labelKey: 'itinerary.addPlaces', onPress: onAddPlaces }
      : { labelKey: 'itinerary.createdPrivatePublish', onPress: onPublish };

  return (
    <View style={styles.card} accessibilityRole="alert">
      <Text style={styles.title} accessibilityRole="header">
        {t(isPublic ? 'itinerary.publishedTitle' : 'itinerary.createdPrivateTitle')}
      </Text>
      <Text style={styles.text}>{t(textKey)}</Text>
      <View style={styles.actions}>
        <AppButton label={t(primary.labelKey)} onPress={primary.onPress} disabled={Boolean(isPublishing)} />
        <AppButton kind="ghost" label={t('itinerary.publishedDismiss')} onPress={onDismiss} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { padding: 16, gap: 6, borderRadius: RADIUS.card, backgroundColor: THEME.accentLight },
  title: { fontSize: TEXT.card, fontWeight: '600', color: THEME.text },
  text: { fontSize: TEXT.small, color: THEME.paragraph, lineHeight: 21 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 8 },
});

export default PublishedNotice;
