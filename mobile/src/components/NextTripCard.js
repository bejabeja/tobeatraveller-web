import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  findNextTrip, getPackingLists, listsForTrip, localCalendarDay, selectAuthUser, selectMyItineraries, selectMyItinerariesLoaded,
  placeName,
} from '@tobeatraveller/shared';
import { useUnfinishedDraft } from '../hooks/useUnfinishedDraft';
import { COLORS, PAGE_GUTTER, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';

const NextTripCard = ({ navigation }) => {
  const { t } = useTranslation();
  const itineraries = useSelector(selectMyItineraries);
  const loaded = useSelector(selectMyItinerariesLoaded);
  const draft = useUnfinishedDraft(useSelector(selectAuthUser)?.id);
  const next = loaded ? findNextTrip(itineraries, localCalendarDay()) : null;
  const nextTripId = next?.itinerary.id;
  // Undefined until its lists are known: offering to start one before (or
  // when they can't be loaded) could make a second list for the same trip.
  const [tripList, setTripList] = useState(undefined);

  // Its packing list, to show how far along it is (or offer to start one).
  // Home stays mounted behind the other screens, so it's fetched again each
  // time it comes back into view: a list just made or ticked shows up.
  useEffect(() => setTripList(undefined), [nextTripId]);
  useFocusEffect(
    useCallback(() => {
      if (!nextTripId) return;
      getPackingLists()
        .then(({ lists }) => setTripList(listsForTrip(lists, nextTripId)[0] ?? null))
        .catch(() => {});
    }, [nextTripId])
  );

  if (!loaded) return null;

  const draftName = draft && (draft.name || t('home.draftUnnamed'));
  const openDraft = () => navigation.navigate(draft.screen);

  // What they left half done comes first when they have no trip coming: it is the next
  // thing they were doing. With one coming it is a link in it, not a second panel.
  if (!next && draft) {
    return <TripPanel label={t('home.draftLabel')} title={draftName} action={t('home.draftContinue')} onPress={openDraft} />;
  }

  if (!next) {
    return (
      <TripPanel
        label={t('home.nextTripLabel')}
        title={t('home.noNextTrip')}
        action={t('home.planTrip')}
        onPress={() => navigation.navigate('CreateItinerary')}
      />
    );
  }

  const { itinerary } = next;
  const when = next.isOngoing
    ? t('home.onTripDay', { day: next.dayOfTrip, total: next.totalDays })
    : t('home.nextTripIn', { count: next.daysUntil });
  return (
    <TripPanel
      label={`${t(next.isOngoing ? 'home.onTripLabel' : 'home.nextTripLabel')} · ${when}`}
      title={itinerary.title}
      text={placeName(itinerary.location)}
      action={t('home.openRoute')}
      onPress={() => navigation.navigate('Itinerary', { id: itinerary.id })}
    >
      {tripList && (
        <PanelLink
          label={t('home.tripListProgress', { name: tripList.name, checked: tripList.checkedCount, total: tripList.itemCount })}
          onPress={() => navigation.navigate('PackingList', { listId: tripList.id, name: tripList.name, itinerary: tripList.itinerary })}
        />
      )}
      {tripList === null && (
        <PanelLink label={t('home.prepareTrip')} onPress={() => navigation.navigate('PackingChecklist', { forTripId: itinerary.id })} />
      )}
      {draft && <PanelLink label={`${t('home.draftLabel')}: ${draftName}`} onPress={openDraft} />}
    </TripPanel>
  );
};

// The one petrol panel of the home, as on the web.
const TripPanel = ({ label, title, text, action, onPress, children }) => (
  <View style={styles.panel}>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.title} accessibilityRole="header">{title}</Text>
    {!!text && <Text style={styles.text}>{text}</Text>}
    <View style={styles.actions}>
      <TouchableOpacity style={styles.button} onPress={onPress} accessibilityRole="button">
        <Text style={styles.buttonText}>{action}</Text>
      </TouchableOpacity>
      {children}
    </View>
  </View>
);

const PanelLink = ({ label, onPress }) => (
  <TouchableOpacity style={styles.link} onPress={onPress} accessibilityRole="button">
    <Text style={styles.linkText}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  panel: { marginHorizontal: PAGE_GUTTER, padding: 20, borderRadius: RADIUS.card, backgroundColor: COLORS.accent },
  label: { fontSize: TEXT.label, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: 'rgba(255,255,255,0.85)' },
  title: { marginTop: 4, fontSize: TEXT.section, lineHeight: 26, fontWeight: '700', color: '#fff' },
  text: { marginTop: 4, fontSize: TEXT.small, color: 'rgba(255,255,255,0.9)' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20, rowGap: 4, marginTop: 14 },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 18, borderRadius: RADIUS.control, backgroundColor: THEME.surface },
  buttonText: { fontSize: TEXT.body, fontWeight: '600', color: THEME.text },
  link: { minHeight: TOUCH_SIZE, justifyContent: 'center' },
  linkText: { fontSize: TEXT.small, fontWeight: '600', color: '#fff', textDecorationLine: 'underline' },
});

export default NextTripCard;
