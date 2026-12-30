import { Linking, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { coverPhotoCredit } from '@tobeatraveller/shared';
import { TEXT, textShadow } from '../utils/styles';

const CoverCredit = ({ credit }) => {
  const { t } = useTranslation();
  const shown = coverPhotoCredit(credit);
  if (!shown) return null;

  return (
    <Text style={styles.credit} accessibilityRole="link" onPress={() => Linking.openURL(shown.sourceUrl)}>
      {t('itinerary.coverCredit', { credit: shown.who })}
    </Text>
  );
};

const styles = StyleSheet.create({
  credit: {
    marginTop: 10,
    color: 'rgba(255,255,255,0.8)',
    fontSize: TEXT.label,
    ...textShadow(1, 0.4, 2),
  },
});

export default CoverCredit;
