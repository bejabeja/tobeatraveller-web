import { useEffect, useRef, useState } from 'react';
import { Alert, ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import {
  aiPaceOptions, dayPlacesPreview, daysToFold, DEFAULT_AI_PACE, GENERATE_TIMEOUT_MESSAGE, generateSmartItinerary,
  isPremiumRequiredError, ANALYTICS_EVENTS, TRIP_KINDS, userFacingError,
} from '@tobeatraveller/shared';
import { trackEvent } from '../../utils/analytics';
import { Card, PlaceCard, s } from './ItineraryFormShared';

export const PlacesSection = ({
  places, days, setPlaces, setDays, isPublic, complete,
  // AI + sync props (optional, only on Create)
  tripDays, destination, category, travellers, budget, currency,
}) => {
  const { t, i18n } = useTranslation();
  const [generating, setGenerating] = useState(false);
  const [pace, setPace] = useState(DEFAULT_AI_PACE);
  const [foldedDays, setFoldedDays] = useState(() => new Set());
  // From 0, so places already there when the section appears (the edit
  // screen shows it once the trip has loaded) count as arriving at once too.
  const previousPlaceCount = useRef(0);
  const foldOnceDaysArrive = useRef(false);

  // Places and days can arrive in separate renders: the folding waits until
  // both are there.
  useEffect(() => {
    if (previousPlaceCount.current === 0 && places.length > 0) foldOnceDaysArrive.current = true;
    previousPlaceCount.current = places.length;
    if (!foldOnceDaysArrive.current) return;
    if (!places.every(place => days.includes(place.dayNumber))) return;
    foldOnceDaysArrive.current = false;
    setFoldedDays(new Set(daysToFold(days, places.length)));
  }, [places, days]);

  const toggleDay = (day) => setFoldedDays(prev => {
    const next = new Set(prev);
    if (next.has(day)) next.delete(day); else next.add(day);
    return next;
  });

  const daysWithPlaces = days.filter(day => places.some(p => p.dayNumber === day));
  const allFolded = daysWithPlaces.length > 0 && daysWithPlaces.every(day => foldedDays.has(day));
  const toggleAllDays = () => setFoldedDays(allFolded ? new Set() : new Set(daysWithPlaces));

  const addPlace = (dayNumber) =>
    setPlaces(prev => [...prev, {
      _key: Date.now().toString(), id: undefined,
      name: '', label: '', description: '', category: 'other',
      dayNumber, lat: 0, lon: 0,
    }]);

  const updatePlace = (key, field, value) =>
    setPlaces(prev => prev.map(p => p._key === key ? { ...p, [field]: value } : p));

  const removePlace = (key) =>
    setPlaces(prev => prev.filter(p => p._key !== key));

  const moveUp = (key, dayPlaces) => {
    const idx = dayPlaces.findIndex(p => p._key === key);
    if (idx <= 0) return;
    setPlaces(prev => {
      const arr = [...prev];
      const gi = arr.findIndex(p => p._key === dayPlaces[idx]._key);
      const prevGi = arr.findIndex(p => p._key === dayPlaces[idx - 1]._key);
      [arr[gi], arr[prevGi]] = [arr[prevGi], arr[gi]];
      return arr;
    });
  };

  const moveDown = (key, dayPlaces) => {
    const idx = dayPlaces.findIndex(p => p._key === key);
    if (idx >= dayPlaces.length - 1) return;
    setPlaces(prev => {
      const arr = [...prev];
      const gi = arr.findIndex(p => p._key === dayPlaces[idx]._key);
      const nextGi = arr.findIndex(p => p._key === dayPlaces[idx + 1]._key);
      [arr[gi], arr[nextGi]] = [arr[nextGi], arr[gi]];
      return arr;
    });
  };

  const moveToDay = (key, newDay) =>
    setPlaces(prev => prev.map(p => p._key === key ? { ...p, dayNumber: newDay } : p));

  const addDay = () => {
    const max = days.length > 0 ? Math.max(...days) : 0;
    setDays(prev => [...prev, max + 1]);
  };

  const syncDays = () => {
    const newDays = Array.from({ length: tripDays }, (_, i) => i + 1);
    setDays(newDays);
  };

  const removeDay = (day) => {
    const count = places.filter(p => p.dayNumber === day).length;
    Alert.alert(
      t('itineraryForm.removeDayTitle'),
      count > 0
        ? t('itineraryForm.removeDayWithPlaces', { day, count })
        : t('itineraryForm.removeDayEmpty', { day }),
      [
        { text: t('itineraryForm.removeDayCancel'), style: 'cancel' },
        {
          text: t('itineraryForm.removeDayConfirm'), style: 'destructive',
          onPress: () => {
            setPlaces(prev => prev
              .filter(p => p.dayNumber !== day)
              .map(p => ({ ...p, dayNumber: p.dayNumber > day ? p.dayNumber - 1 : p.dayNumber }))
            );
            const shiftDays = dayNumbers => [...dayNumbers].filter(d => d !== day).map(d => d > day ? d - 1 : d);
            setDays(shiftDays);
            setFoldedDays(prev => new Set(shiftDays(prev)));
          },
        },
      ]
    );
  };

  const handleGenerateAI = () => {
    if (!destination?.name && !destination) return;
    if (places.length > 0) {
      Alert.alert(
        t('itineraryForm.confirmRegenerateTitle'),
        t('itineraryForm.confirmRegenerateDesc'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('itineraryForm.generateWithAI'), style: 'destructive', onPress: runGenerateAI },
        ]
      );
      return;
    }
    runGenerateAI();
  };

  const runGenerateAI = async () => {
    const destName = destination?.name ?? destination;
    setGenerating(true);
    try {
      const data = await generateSmartItinerary({
        destination: destName,
        destinationCoordinates: destination?.coordinates,
        days: tripDays || days.length || 1,
        category,
        numberOfTravellers: travellers,
        budget,
        currency,
        pace,
        language: i18n.language,
      });
      const generated = (data.places ?? []).map((p, i) => ({
        _key: `ai-${i}-${Date.now()}`,
        id: undefined,
        name: p.title ?? '',
        label: p.label ?? p.title ?? '',
        description: p.description ?? '',
        category: p.category ?? 'other',
        dayNumber: p.dayNumber ?? 1,
        lat: parseFloat(p.latitude ?? p.lat ?? 0),
        lon: parseFloat(p.longitude ?? p.lng ?? 0),
      }));
      trackEvent(ANALYTICS_EVENTS.AI_ITINERARY_GENERATED, { kind: TRIP_KINDS.ITINERARY, pace, days: tripDays || days.length || 1 });
      setPlaces(generated);
      const uniqueDays = [...new Set(generated.map(p => p.dayNumber))].sort((a, b) => a - b);
      setDays(uniqueDays.length > 0 ? uniqueDays : [1]);
      setFoldedDays(new Set(daysToFold(uniqueDays, generated.length)));
    } catch (error) {
      if (isPremiumRequiredError(error)) {
        Alert.alert(t('premium.requiredTitle'), t('premium.requiredDesc'));
      } else {
        Alert.alert(
          t('errors.somethingWrong'),
          error.message === GENERATE_TIMEOUT_MESSAGE ? t('itineraryForm.generateTimeout') : (userFacingError(t, error, t('itineraryForm.errorGenerate')))
        );
      }
    } finally {
      setGenerating(false);
    }
  };

  const canGenerate = !!(destination?.name ?? destination);
  const showSyncHint = tripDays && tripDays > days.length;

  return (
    <Card title={t('itineraryForm.placesCount', { count: places.length })} badge={complete}>
      {/* Pace selector */}
      <View style={s.paceRow}>
        {aiPaceOptions.map(({ value, labelKey, descKey }) => (
          <TouchableOpacity
            key={value}
            style={[s.paceChip, pace === value && s.paceChipOn]}
            onPress={() => setPace(value)}
          >
            <Text style={[s.paceChipText, pace === value && s.paceChipTextOn]}>
              {t(`itineraryForm.${labelKey}`)}
            </Text>
            <Text style={[s.paceChipDesc, pace === value && s.paceChipTextOn]}>
              {t(`itineraryForm.${descKey}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* AI generation button */}
      <View style={s.aiRow}>
        <TouchableOpacity
          style={[s.aiBtn, (!canGenerate || generating) && s.aiBtnDisabled]}
          onPress={handleGenerateAI}
          disabled={!canGenerate || generating}
        >
          {generating
            ? <ActivityIndicator size="small" color="#fff" />
            : <Text style={s.aiBtnText}>{t('itineraryForm.generateWithAI')}</Text>
          }
        </TouchableOpacity>
        {!canGenerate && (
          <Text style={s.aiHint}>{t('itineraryForm.setDestinationFirst')}</Text>
        )}
      </View>
      {canGenerate && !generating && places.length === 0 && (
        <Text style={s.aiHint}>{t('itineraryForm.generateWithAIHint')}</Text>
      )}

      {/* Days/dates sync nudge */}
      {showSyncHint && (
        <View style={s.syncHint}>
          <Text style={s.syncHintText}>
            {t('itineraryForm.tripIsDays', { tripDays, count: days.length })}
          </Text>
          <TouchableOpacity style={s.syncBtn} onPress={syncDays}>
            <Text style={s.syncBtnText}>{t('itineraryForm.setToDays', { count: tripDays })}</Text>
          </TouchableOpacity>
        </View>
      )}

      {daysWithPlaces.length > 1 && (
        <TouchableOpacity style={s.foldAllBtn} onPress={toggleAllDays}>
          <Text style={s.foldAllText}>{allFolded ? t('itineraryForm.unfoldAllDays') : t('itineraryForm.foldAllDays')}</Text>
        </TouchableOpacity>
      )}

      {days.map(day => {
        const dayPlaces = places.filter(p => p.dayNumber === day);
        const isFolded = foldedDays.has(day) && dayPlaces.length > 0;
        const preview = isFolded && dayPlacesPreview(dayPlaces.map(p => p.name));
        return (
          <View key={day} style={s.daySection}>
            <View style={s.dayHeader}>
              <TouchableOpacity
                style={s.dayToggle}
                onPress={() => toggleDay(day)}
                disabled={dayPlaces.length === 0}
                accessibilityRole="button"
                accessibilityState={dayPlaces.length > 0 ? { expanded: !isFolded } : undefined}
              >
                {dayPlaces.length > 0 && (
                  <Ionicons name={isFolded ? 'chevron-forward' : 'chevron-down'} size={16} color="#6b7280" />
                )}
                <Text style={s.dayTitle}>{t('itineraryForm.dayTitle', { day })}</Text>
                <Text style={s.dayCount}>{t('itineraryForm.placesInDay', { count: dayPlaces.length })}</Text>
              </TouchableOpacity>
              {days.length > 1 && (
                <TouchableOpacity onPress={() => removeDay(day)} style={s.removeDayBtn}>
                  <Text style={s.removeDayText}>{t('itineraryForm.removeDay')}</Text>
                </TouchableOpacity>
              )}
            </View>
            {isPublic && dayPlaces.length === 0 && (
              <Text style={s.dayWarning}>{t('itineraryForm.addPlaceWarning')}</Text>
            )}
            {isFolded ? (
              <TouchableOpacity onPress={() => toggleDay(day)}>
                <Text style={s.dayPreview} numberOfLines={1}>
                  {[preview.names.join(' · '), preview.moreCount > 0 && t('itineraryForm.dayMorePlaces', { count: preview.moreCount })]
                    .filter(Boolean).join(' ')}
                </Text>
              </TouchableOpacity>
            ) : (
              <>
                {dayPlaces.map((place, idx) => (
                  <PlaceCard
                    key={place._key}
                    place={place}
                    days={days}
                    currentDay={day}
                    onMoveToDay={newDay => moveToDay(place._key, newDay)}
                    onMoveUp={() => moveUp(place._key, dayPlaces)}
                    onMoveDown={() => moveDown(place._key, dayPlaces)}
                    isFirst={idx === 0}
                    isLast={idx === dayPlaces.length - 1}
                    onUpdate={(field, val) => updatePlace(place._key, field, val)}
                    onRemove={() => removePlace(place._key)}
                  />
                ))}
                <TouchableOpacity style={s.addPlaceBtn} onPress={() => addPlace(day)}>
                  <Text style={s.addPlaceBtnText}>{t('itineraryForm.addPlaceToDay', { day })}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        );
      })}
      {places.length > 0 && (
        <TouchableOpacity style={s.addDayBtn} onPress={addDay}>
          <Text style={s.addDayBtnText}>{t('itineraryForm.addDay', { day: Math.max(...days) + 1 })}</Text>
        </TouchableOpacity>
      )}
    </Card>
  );
};
