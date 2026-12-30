import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { ANALYTICS_EVENTS, cloneItinerary, selectIsAuthenticated, setUserInfoItineraries } from '@tobeatraveller/shared';
import AppButton from '../../components/AppButton';
import { SIGN_IN_REASONS, useSignInPrompt } from '../../components/SignInPrompt';
import { trackEvent } from '../../utils/analytics';
import { PAGE_GUTTER, THEME } from '../../utils/styles';

// The one thing to do with someone else's route: keep it. It becomes one of their own, private and
// free to change, and opens.
const SaveTripBar = ({ itinerary, navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const promptSignIn = useSignInPrompt();
  const [isSaving, setIsSaving] = useState(false);

  const open = (id) => navigation.push('Itinerary', { id });

  const save = async () => {
    if (!isAuthenticated) { promptSignIn(SIGN_IN_REASONS.SAVE); return; }
    setIsSaving(true);
    try {
      const copy = await cloneItinerary(itinerary.id);
      trackEvent(ANALYTICS_EVENTS.TRIP_CLONED);
      dispatch(setUserInfoItineraries());
      open(copy.id);
      Alert.alert(t('itinerary.savedToMyTrips'));
    } catch {
      Alert.alert(t('errors.somethingWrong'), t('itinerary.saveToMyTripsFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
      {itinerary.savedTripId ? (
        <AppButton icon="bookmark" label={t('itinerary.openSavedTrip')} onPress={() => open(itinerary.savedTripId)} />
      ) : (
        <AppButton
          icon="bookmark-outline"
          label={t(isSaving ? 'common.saving' : 'itinerary.saveToMyTrips')}
          onPress={save}
          disabled={isSaving}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    paddingTop: 12, paddingHorizontal: PAGE_GUTTER,
    borderTopWidth: 1, borderTopColor: THEME.line, backgroundColor: THEME.surface,
  },
});

export default SaveTripBar;
