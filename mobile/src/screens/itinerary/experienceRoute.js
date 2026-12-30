import { Alert } from 'react-native';
import { DEFAULT_AI_PACE, experienceDates, experienceDays, isCalendarDay, joinStepNote, NO_TRIP_CATEGORY } from '@tobeatraveller/shared';

// What the AI is asked for.
export const NEW_BRIEF = {
  destination: null, days: 7, startDateText: '', category: NO_TRIP_CATEGORY, travelers: 1, pace: DEFAULT_AI_PACE, intention: '',
};

const isNamed = ({ name }) => Boolean(name.trim());

// Says what is missing, with the way to put it right, and tells whether it can be saved.
export const isReadyToSave = ({ t, title, brief, stops, isPublic, onKeepPrivate, onAddStop }) => {
  const ce = (key) => t(`createExperience.${key}`);
  if (!title.trim()) { Alert.alert(ce('addTitleError')); return false; }
  if (!brief.destination?.name) { Alert.alert(ce('enterDest')); return false; }
  if (brief.startDateText && !isCalendarDay(brief.startDateText)) { Alert.alert(ce('invalidDate')); return false; }
  // Public and without stops it would show empty in Explore, and the API turns it down: two ways on.
  if (isPublic && !stops.some(isNamed)) {
    Alert.alert(ce('publishNeedsMoment'), undefined, [
      { text: ce('keepPrivate'), onPress: onKeepPrivate },
      { text: ce('addMoment'), onPress: onAddStop },
    ]);
    return false;
  }
  return true;
};

export const routeBody = ({ title, brief, stops, isPublic, vehicleType }) => {
  const { destination, startDateText, days, travelers, category } = brief;
  return {
    title: title.trim(),
    location: {
      name: destination.name,
      label: destination.label ?? destination.name,
      lat: destination.coordinates?.lat ?? 0,
      lon: destination.coordinates?.lon ?? 0,
    },
    ...experienceDates(startDateText || null, experienceDays(days, stops)),
    numberOfPeople: travelers,
    category, isPublic, vehicleType,
    places: stops.filter(isNamed).map((stop, index) => ({
      id: stop._id,
      description: joinStepNote(stop.description, stop.personalNote),
      category: stop.category || 'other',
      orderIndex: index,
      dayNumber: stop.dayNumber,
      infoPlace: { name: stop.name, label: stop.name, lat: stop.lat || 0, lon: stop.lon || 0 },
    })),
  };
};

// A photo already on the server, which starts with http, is not sent again.
export const routeFormData = (body, photoUri) => {
  const formData = new FormData();
  if (photoUri && !photoUri.startsWith('http')) {
    const name = photoUri.split('/').pop();
    const isPng = name.toLowerCase().endsWith('.png');
    formData.append('file', { uri: photoUri, name, type: isPng ? 'image/png' : 'image/jpeg' });
  }
  formData.append('itinerary', JSON.stringify(body));
  return formData;
};
