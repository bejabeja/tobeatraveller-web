import { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import AppButton from '../../components/AppButton';
import { styles } from './itineraryScreenStyles';

const CUT_LINES = 3;
// About what fits in those lines on a phone: a shorter text is shown whole.
const CUT_FROM_LENGTH = 130;

// Cut to a few lines, so a long text does not push the route itself down.
const TripDescription = ({ text }) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > CUT_FROM_LENGTH;

  return (
    <View>
      <Text style={styles.sectionTitle} accessibilityRole="header">{t('itinerary.aboutTrip')}</Text>
      <Text style={styles.description} numberOfLines={isLong && !expanded ? CUT_LINES : undefined}>{text}</Text>
      {isLong && (
        <AppButton
          kind="link"
          label={t(expanded ? 'profile.aboutReadLess' : 'profile.aboutReadMore')}
          onPress={() => setExpanded((open) => !open)}
        />
      )}
    </View>
  );
};

export default TripDescription;
