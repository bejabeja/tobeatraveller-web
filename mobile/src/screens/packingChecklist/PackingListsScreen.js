import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  ANALYTICS_EVENTS, createPackingList, getPackingLists, isNetworkError, isPackingListCapReachedError, localCalendarDay,
  PACKING_TEMPLATES, packingTemplateItems, selectAuthUser, selectMyItineraries, selectMyItinerariesLoaded, suggestedTemplateForTrip, toAppLanguage,
  tripsToLinkTo,
} from '@tobeatraveller/shared';
import FeatureLoadState from '../../components/FeatureLoadState';
import PackingListFormModal from '../../components/PackingListFormModal';
import { usePackingListProgress } from '../../hooks/usePackingListProgress';
import { useRefetchAfterSync } from '../../offline/useOutbox';
import { trackEvent } from '../../utils/analytics';
import { cacheGet, cacheSet, packingListsCacheKey } from '../../utils/offlineCache';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { TextLinesSkeleton } from '../../components/Skeleton';

// Every list someone keeps (before driving off, a weekend, winter...), each
// with how far along it is.
const SKELETON_CARDS = 3;

const PackingListsScreen = ({ navigation, route }) => {
  const { t, i18n } = useTranslation();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const insets = useSafeAreaInsets();
  // The session user rather than the full profile: it is restored even when
  // the app opens offline, so the cached lists can still be found.
  const authUser = useSelector(selectAuthUser);
  const cacheKey = packingListsCacheKey(authUser?.id);
  const trips = tripsToLinkTo(useSelector(selectMyItineraries), localCalendarDay());
  const tripsLoaded = useSelector(selectMyItinerariesLoaded);
  // Opened from a trip (the home card or its page) to start a list for it.
  const forTripId = route?.params?.forTripId ?? null;
  const forTrip = trips.find(trip => trip.id === forTripId);

  const [lists, setLists] = useState([]);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [showingCached, setShowingCached] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [capReached, setCapReached] = useState(false);
  const progressOf = usePackingListProgress(lists);

  const fetchLists = async () => {
    try {
      const result = await getPackingLists();
      setLists(result.lists);
      setUsage(result.freeTierUsage);
      setLoadError(null);
      setShowingCached(false);
      cacheSet(cacheKey, result);
    } catch (err) {
      const cached = isNetworkError(err) ? await cacheGet(cacheKey) : null;
      if (cached) {
        setLists(cached.lists);
        setUsage(cached.freeTierUsage);
        setLoadError(null);
        setShowingCached(true);
        return;
      }
      setLoadError('error');
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchLists().finally(() => setLoading(false));
    }, [])
  );

  useRefetchAfterSync(fetchLists);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchLists();
    setRefreshing(false);
  };

  const atFreeLimit = !!usage?.limited && usage.used >= usage.limit;

  const openForm = () => {
    setCapReached(atFreeLimit);
    setFormOpen(true);
  };

  // Once the lists are in, so a free plan with no room left offers Premium
  // straight away, and the trips, so the form starts out for that trip.
  useEffect(() => {
    if (forTripId && !loading && tripsLoaded) openForm();
  }, [forTripId, loading, tripsLoaded]);

  const closeForm = () => {
    setFormOpen(false);
    if (forTripId) navigation.setParams({ forTripId: undefined });
  };

  const openList = (list) => navigation.navigate('PackingList', { listId: list.id, name: list.name, itinerary: list.itinerary });

  const seePlans = () => {
    setFormOpen(false);
    navigation.navigate('Subscription');
  };

  // Creating a list needs the server (it counts against the free plan), so
  // it isn't queued offline like ticking things off is.
  const createList = async ({ name, template, itineraryId }) => {
    try {
      const list = await createPackingList({ name, items: packingTemplateItems(template, toAppLanguage(i18n.language)), itineraryId });
      trackEvent(ANALYTICS_EVENTS.PACKING_LIST_CREATED, { template, for_trip: Boolean(itineraryId) });
      closeForm();
      openList(list);
    } catch (err) {
      if (isPackingListCapReachedError(err)) {
        setCapReached(true);
        return;
      }
      Alert.alert(t('errors.somethingWrong'), isNetworkError(err) ? t('errors.networkError') : (err?.message || p('saveError')));
    }
  };

  // The empty screen has the button itself: never the same one twice.
  const showsEmptyAction = !loading && !loadError && lists.length === 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <Ionicons name="chevron-back" size={24} color={THEME.text} />
          </TouchableOpacity>
          <View style={styles.headerTitles}>
            <Text style={styles.title}>{p('title')}</Text>
            {usage?.limited && (
              <Text style={[styles.usage, atFreeLimit && styles.usageFull]}>
                {p('freeTierUsage', { used: usage.used, limit: usage.limit })}
              </Text>
            )}
          </View>
          {!showsEmptyAction && (
            <TouchableOpacity style={styles.newBtn} onPress={openForm} accessibilityRole="button">
              <Ionicons name={atFreeLimit ? 'sparkles' : 'add'} size={16} color="#fff" />
              <Text style={styles.newBtnText}>{atFreeLimit ? t('tools.unlockMore') : p('newList')}</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.purpose}>{p('purpose')}</Text>
      </View>

      {showingCached && (
        <View style={styles.cachedBanner}>
          <Text style={styles.cachedBannerText}>{t('common.showingCachedData')}</Text>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />}
      >
        {loading ? (
          Array.from({ length: SKELETON_CARDS }, (_, i) => (
            <View key={i} style={styles.card} accessibilityState={{ busy: true }}>
              <View style={styles.cardBody}><TextLinesSkeleton widths={['55%', '30%']} /></View>
            </View>
          ))
        ) : loadError ? (
          <FeatureLoadState status={loadError} onRetry={fetchLists} />
        ) : lists.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="checkbox-outline" size={36} color={THEME.secondary} />
            <Text style={styles.emptyText}>{p('noLists')}</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={openForm} accessibilityRole="button">
              <Text style={styles.newBtnText}>{p('newList')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          lists.map((list) => {
            const { itemCount, checkedCount } = progressOf(list);
            return (
              <TouchableOpacity key={list.id} style={styles.card} onPress={() => openList(list)} accessibilityRole="button">
                <View style={styles.cardBody}>
                  <Text style={styles.cardName}>{list.name}</Text>
                  {list.itinerary && <Text style={styles.cardTrip} numberOfLines={1}>{p('forTrip', { title: list.itinerary.title })}</Text>}
                  <Text style={styles.cardMeta}>
                    {itemCount === 0 ? p('listEmpty') : p('listProgress', { checked: checkedCount, total: itemCount })}
                  </Text>
                  {itemCount > 0 && (
                    <View style={styles.bar}>
                      <View style={[styles.barFill, { width: `${(checkedCount / itemCount) * 100}%` }]} />
                    </View>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.secondary} />
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      <PackingListFormModal
        key={formOpen ? 'open' : 'closed'}
        visible={formOpen}
        title={p('newList')}
        submitLabel={p('createList')}
        withTemplates
        trips={trips}
        initialTripId={forTrip ? forTrip.id : null}
        initialTemplate={forTrip ? suggestedTemplateForTrip(forTrip) : PACKING_TEMPLATES.EMPTY}
        capReached={capReached}
        onClose={closeForm}
        onSubmit={createList}
        onSeePlans={seePlans}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },
  header: {
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12,
    backgroundColor: THEME.page,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  backBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerTitles: { flexGrow: 1, maxWidth: '62%' },
  title: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  usage: { fontSize: TEXT.label, color: THEME.secondary, marginTop: 2 },
  purpose: { fontSize: TEXT.small, color: THEME.secondary, marginTop: 8 },
  usageFull: { color: COLORS.accent, fontWeight: '600' },
  newBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    flexShrink: 1, marginLeft: 8, backgroundColor: COLORS.primary, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 14,
  },
  newBtnText: { flexShrink: 1, textAlign: 'center', color: '#fff', fontWeight: '600', fontSize: TEXT.small },
  cachedBanner: { paddingVertical: 6, paddingHorizontal: 16, backgroundColor: THEME.warningLight },
  cachedBannerText: { fontSize: TEXT.label, color: THEME.warningText, fontWeight: '600' },
  scroll: { padding: 16, gap: 12 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: THEME.surface, borderRadius: RADIUS.card,
    padding: 16,
  },
  cardBody: { flex: 1, gap: 4 },
  cardName: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text },
  cardMeta: { fontSize: TEXT.small, color: THEME.secondary },
  cardTrip: { fontSize: TEXT.label, fontWeight: '600', color: COLORS.accent },
  bar: { height: 6, borderRadius: RADIUS.pill, backgroundColor: THEME.surfaceMuted, overflow: 'hidden', marginTop: 4 },
  barFill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: COLORS.accent },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 24, gap: 12 },
  emptyText: { fontSize: TEXT.body, color: THEME.secondary, textAlign: 'center', lineHeight: 21 },
  emptyBtn: { backgroundColor: COLORS.primary, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 22 },
});

export default PackingListsScreen;
