import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TRIP_TITLE_MAX_LENGTH } from '@tobeatraveller/shared';
import AppButton from '../../components/AppButton';
import { PhotoPickerCard } from '../../components/PhotoPickerCard';
import { TEXT, THEME } from '../../utils/styles';
import { Card, Field, s, VisibilitySection } from './ItineraryFormShared';
import RouteStops from './RouteStops';

// The route to be read and put right before keeping it. `children` go last.
const RouteReview = ({
  title, onTitleChange, photoUri, onPhotoChange, days, stops, onOpenStop, onAddStop, onMakeAnother, isPublic, onPublicChange, children,
}) => {
  const { t } = useTranslation();

  return (
    <>
      <Card title={t('itineraryForm.basicInfo')}>
        <Field label={t('createExperience.experienceName')}>
          <TextInput
            style={s.input}
            value={title}
            onChangeText={onTitleChange}
            placeholder={t('createExperience.namePlaceholder')}
            placeholderTextColor={THEME.secondary}
            maxLength={TRIP_TITLE_MAX_LENGTH}
          />
        </Field>
      </Card>

      <PhotoPickerCard photoUri={photoUri} onChange={onPhotoChange} />

      <View>
        <View style={styles.top}>
          <Text style={styles.facts}>{t('itineraryForm.dayCount', { count: days })} · {t('itinerary.stopCount', { count: stops.length })}</Text>
          <AppButton kind="link" label={t('planTrip.another')} onPress={onMakeAnother} />
        </View>
        <RouteStops stops={stops} onOpenStop={onOpenStop} />
        <AppButton kind="outline" icon="add" style={styles.add} label={t('createExperience.addMoment')} onPress={onAddStop} />
      </View>

      <VisibilitySection value={isPublic} onChange={onPublicChange} />
      {children}
    </>
  );
};

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  facts: { flex: 1, fontSize: TEXT.small, color: THEME.secondary },
  add: { marginTop: 12 },
});

export default RouteReview;
