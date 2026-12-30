import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  ANALYTICS_EVENTS, GENERATE_TIMEOUT_MESSAGE, generateSmartItinerary, isPremiumRequiredError, TRIP_KINDS, userFacingError,
} from '@tobeatraveller/shared';
import { trackEvent } from '../utils/analytics';

const asStop = (place, index) => ({
  _key: `ai-${index}`,
  name: place.title ?? '',
  description: place.description ?? '',
  category: place.category ?? 'other',
  dayNumber: place.dayNumber ?? 1,
  lat: parseFloat(place.latitude ?? place.lat ?? 0),
  lon: parseFloat(place.longitude ?? place.lng ?? 0),
  personalNote: '',
});

// Asks the AI for a route. Once given up, an answer that comes late is left out.
export const useAiRoute = (onReady) => {
  const { t, i18n } = useTranslation();
  const [preparing, setPreparing] = useState(false);
  const lastRequest = useRef(0);

  const giveUp = () => {
    lastRequest.current += 1;
    setPreparing(false);
  };

  const prepare = async ({ destination, days, category, travelers, intention, pace }) => {
    const request = ++lastRequest.current;
    const isGivenUp = () => request !== lastRequest.current;
    setPreparing(true);
    try {
      const { places, estimatedBudget } = await generateSmartItinerary({
        destination: destination.name, destinationCoordinates: destination.coordinates, days, category,
        numberOfTravellers: travelers, budget: null, currency: 'EUR',
        intention: intention.trim() || undefined,
        language: i18n.language,
        pace,
      });
      if (isGivenUp()) return;
      trackEvent(ANALYTICS_EVENTS.AI_ITINERARY_GENERATED, { kind: TRIP_KINDS.EXPERIENCE, pace, days });
      onReady({ stops: (places ?? []).map(asStop), estimatedBudget: estimatedBudget ?? null });
    } catch (error) {
      if (isGivenUp()) return;
      if (isPremiumRequiredError(error)) {
        Alert.alert(t('premium.requiredTitle'), t('premium.requiredDesc'));
      } else {
        Alert.alert(
          t('errors.somethingWrong'),
          error.message === GENERATE_TIMEOUT_MESSAGE
            ? t('createExperience.generateTimeout')
            : userFacingError(t, error, t('createExperience.generateError')),
        );
      }
    } finally {
      if (!isGivenUp()) setPreparing(false);
    }
  };

  return { preparing, prepare, giveUp };
};
