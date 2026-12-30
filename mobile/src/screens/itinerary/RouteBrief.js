import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AI_INTENTION_MAX_LENGTH, placeName } from '@tobeatraveller/shared';
import ExperienceStartDate from '../../components/ExperienceStartDate';
import { THEME } from '../../utils/styles';
import { DestinationField } from './DestinationField';
import { Card, CategorySection, Field, PacePicker, s, Stepper } from './ItineraryFormShared';

const MAX_DAYS = 30;
const MAX_TRAVELERS = 20;

// What the AI needs to know to make a route.
const RouteBrief = ({ brief, onChange, destinationError }) => {
  const { t } = useTranslation();
  const { destination, days, startDateText, category, travelers, pace, intention } = brief;

  return (
    <>
      <Card title={t('itineraryForm.basicInfo')}>
        <DestinationField value={destination} onChange={(value) => onChange({ destination: value })} error={destinationError} />
        <View style={styles.counters}>
          <Field label={t('planTrip.days')} style={styles.counter}>
            <Stepper value={days} max={MAX_DAYS} onChange={(value) => onChange({ days: value })} />
          </Field>
          <Field label={t('createExperience.travelers')} style={styles.counter}>
            <Stepper value={travelers} max={MAX_TRAVELERS} onChange={(value) => onChange({ travelers: value })} />
          </Field>
        </View>
        <ExperienceStartDate value={startDateText} days={days} onChange={(value) => onChange({ startDateText: value })} />
      </Card>

      <CategorySection value={category} onChange={(value) => onChange({ category: value })} />

      <Card title={t('planTrip.wishes')}>
        <Field label={t('createExperience.paceLabel')}>
          <PacePicker value={pace} onChange={(value) => onChange({ pace: value })} />
        </Field>
        <Field label={t('planTrip.moreWishes')}>
          <TextInput
            style={[s.input, s.textarea]}
            value={intention}
            onChangeText={(value) => onChange({ intention: value })}
            placeholder={t('createExperience.intentionPlaceholder', { destination: placeName(destination) || '…' })}
            placeholderTextColor={THEME.secondary}
            accessibilityLabel={t('planTrip.moreWishes')}
            multiline
            maxLength={AI_INTENTION_MAX_LENGTH}
          />
        </Field>
      </Card>
    </>
  );
};

const styles = StyleSheet.create({
  counters: { flexDirection: 'row', gap: 12 },
  counter: { flex: 1 },
});

export default RouteBrief;
