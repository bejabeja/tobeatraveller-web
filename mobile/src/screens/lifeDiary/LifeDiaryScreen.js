import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator, Alert, FlatList, Image, RefreshControl,
  ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  formatCalendarDay, getLifeDiaryEntries, isNetworkError, LIFE_DIARY_PAGE_SIZE, isPremiumRequiredError, selectAuthUser,
  locationLine,
  placeName,
} from '@tobeatraveller/shared';
import FeatureLoadState from '../../components/FeatureLoadState';
import { PendingChangesNotice } from '../../components/PendingChangesNotice';
import { PendingSyncBadge } from '../../components/PendingSyncBadge';
import { runOrQueue } from '../../offline/outbox';
import { applyPendingChanges, CHANGE_KINDS, COLLECTIONS, sortByEntryDateDesc } from '@tobeatraveller/shared';
import { useOutbox, useRefetchAfterSync } from '../../offline/useOutbox';
import { cacheGet, cacheSet } from '../../utils/offlineCache';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { TextLinesSkeleton } from '../../components/Skeleton';

// The icons are small and sit next to each other: the touch area reaches halfway to the neighbour.

const ENTRY_DATE_FORMAT = { day: 'numeric', month: 'short', year: 'numeric' };

const LifeDiaryScreen = ({ navigation }) => {
  const { t, i18n } = useTranslation();
  const entryDay = (day) => formatCalendarDay(day, i18n.language, ENTRY_DATE_FORMAT);
  const d = (key, vars) => t(`lifeDiary.${key}`, vars);
  const insets = useSafeAreaInsets();
  // The session user rather than the full profile: it is restored even when
  // the app opens offline, so the cached data can still be found.
  const authUser = useSelector(selectAuthUser);
  const cacheKey = `lifediary:entries:${authUser?.id}`;

  const [serverEntries, setServerEntries] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [loadError, setLoadError] = useState(null); // null | 'premium' | 'error'
  const [showingCached, setShowingCached] = useState(false);
  const { changes } = useOutbox();
  const entries = useMemo(
    () => sortByEntryDateDesc(applyPendingChanges(serverEntries, changes, COLLECTIONS.LIFE_DIARY)),
    [serverEntries, changes]
  );

  const fetchEntries = async () => {
    try {
      const page = await getLifeDiaryEntries({ limit: LIFE_DIARY_PAGE_SIZE });
      const list = Array.isArray(page?.entries) ? page.entries : [];
      setServerEntries(list);
      setTotalCount(page?.totalCount ?? list.length);
      setLoadError(null);
      setShowingCached(false);
      cacheSet(cacheKey, list);
    } catch (err) {
      if (isNetworkError(err)) {
        const cached = await cacheGet(cacheKey);
        if (cached) {
          setServerEntries(cached);
          setTotalCount(cached.length);
          setLoadError(null);
          setShowingCached(true);
          return;
        }
      }
      setServerEntries([]);
      setTotalCount(0);
      setShowingCached(false);
      setLoadError(isPremiumRequiredError(err) ? 'premium' : 'error');
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchEntries().finally(() => setLoading(false));
    }, [])
  );

  // From where the list ends, not from a page number: an entry added or deleted meanwhile
  // would otherwise make one skipped or shown twice. What is loaded is what stays on the device.
  const loadMore = async () => {
    if (loadingMore || showingCached || serverEntries.length >= totalCount) return;
    setLoadingMore(true);
    try {
      const page = await getLifeDiaryEntries({ limit: LIFE_DIARY_PAGE_SIZE, offset: serverEntries.length });
      // An empty page is the end, whatever the total says: asking again would never end.
      if (page.entries.length === 0) {
        setTotalCount(serverEntries.length);
        return;
      }
      const known = new Set(serverEntries.map((entry) => entry.id));
      const merged = [...serverEntries, ...page.entries.filter((entry) => !known.has(entry.id))];
      setServerEntries(merged);
      setTotalCount(page.totalCount);
      cacheSet(cacheKey, merged);
    } catch {
      Alert.alert(t('errors.somethingWrong'), d('loadMoreError'));
    } finally {
      setLoadingMore(false);
    }
  };

  useRefetchAfterSync(fetchEntries);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchEntries();
    setRefreshing(false);
  };

  const toggleExpanded = (id) => setExpandedId(prev => (prev === id ? null : id));

  const handleDelete = (entry) => {
    Alert.alert(
      d('deleteConfirmTitle'),
      d('deleteConfirmDesc'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              const { queued } = await runOrQueue({
                collection: COLLECTIONS.LIFE_DIARY,
                kind: CHANGE_KINDS.DELETE,
                entityId: entry.id,
                label: placeName(entry.location) || entryDay(entry.entryDate),
              });
              if (!queued) fetchEntries();
            } catch (err) {
              Alert.alert(t('errors.somethingWrong'), err?.message || d('deleteError'));
            }
          },
        },
      ]
    );
  };

  // The empty screen has the button itself: never the same one twice.
  const showsEmptyAction = !loading && !loadError && entries.length === 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{d('title')}</Text>
        {loadError !== 'premium' && !showsEmptyAction && (
          <TouchableOpacity
            style={styles.newBtn}
            onPress={() => navigation.navigate('LifeDiaryEntryForm')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.newBtnText}>+ {d('addEntry')}</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.purpose}>{d('purpose')}</Text>

      <PendingChangesNotice />
      {showingCached && (
        <View style={styles.cachedBanner}>
          <Text style={styles.cachedBannerText}>{t('common.showingCachedData')}</Text>
        </View>
      )}

      <FlatList
        data={loading && !entries.length
          ? Array.from({ length: 3 }, (_, i) => ({ id: `sk-${i}`, _skeleton: true }))
          : entries
        }
        keyExtractor={item => item.id}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={COLORS.accent} style={styles.loadingMore} /> : null}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={
          !loading ? (
            loadError ? (
              <FeatureLoadState status={loadError} onRetry={fetchEntries} />
            ) : (
              <View style={styles.empty}>
                <Ionicons name="book-outline" size={36} color={THEME.secondary} />
                <Text style={styles.emptyTitle}>{d('noEntries')}</Text>
                <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('LifeDiaryEntryForm')} accessibilityRole="button">
                  <Text style={styles.emptyBtnText}>{d('addEntry')}</Text>
                </TouchableOpacity>
              </View>
            )
          ) : null
        }
        renderItem={({ item }) => {
          if (item._skeleton) return <View style={styles.entry}><TextLinesSkeleton widths={['35%', '25%', '90%', '60%']} /></View>;

          const expanded = expandedId === item.id;
          const hasMore = !!(item.lessonLearned || item.memories || item.peopleMet);

          return (
            <View style={styles.entry}>
              <View style={styles.entryTop}>
                <View style={styles.entryPlace}>
                  {!!item.location?.name && (
                    <View style={styles.entryLocationRow}>
                      <Ionicons name="location-outline" size={13} color={THEME.secondary} />
                      <Text style={styles.entryLocation}>
                        {locationLine(item.location)}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.entryDate}>{entryDay(item.entryDate)}</Text>
                </View>
                <View style={styles.entryActions}>
                  <TouchableOpacity
                    style={styles.entryActionBtn}
                    onPress={() => navigation.navigate('LifeDiaryEntryForm', { entry: item })}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.edit')}
                  >
                    <Ionicons name="pencil-outline" size={18} color={THEME.secondary} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.entryActionBtn} onPress={() => handleDelete(item)} accessibilityRole="button" accessibilityLabel={t('common.delete')}>
                    <Ionicons name="trash-outline" size={18} color={THEME.secondary} />
                  </TouchableOpacity>
                </View>
              </View>

              {item.images?.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
                  {item.images.map(image => (
                    <Image key={image.id} source={{ uri: image.photoUrl }} style={styles.photo} resizeMode="cover" />
                  ))}
                </ScrollView>
              )}

              {!!item.bestMoment && <Text style={styles.excerpt}>"{item.bestMoment}"</Text>}

              <PendingSyncBadge item={item} />

              {item.wouldReturn != null && (
                <View style={[styles.badge, item.wouldReturn ? styles.badgeYes : styles.badgeNo]}>
                  <Text style={[styles.badgeText, item.wouldReturn ? styles.badgeTextYes : styles.badgeTextNo]}>
                    {item.wouldReturn ? d('wouldReturnBadge') : d('wouldNotReturnBadge')}
                  </Text>
                </View>
              )}

              {expanded && (
                <View style={styles.details}>
                  {!!item.lessonLearned && (
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>{d('lessonLearnedLabel')}: </Text>{item.lessonLearned}
                    </Text>
                  )}
                  {!!item.memories && <Text style={styles.memories}>{item.memories}</Text>}
                  {!!item.peopleMet && (
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>{d('peopleMetLabel')}: </Text>{item.peopleMet}
                    </Text>
                  )}
                </View>
              )}

              {hasMore && (
                <TouchableOpacity onPress={() => toggleExpanded(item.id)}>
                  <Text style={styles.readMore}>{expanded ? t('common.close') : d('readMore')}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  loadingMore: { marginVertical: 16 },
  cachedBanner: {
    paddingVertical: 6, paddingHorizontal: 16,
    backgroundColor: THEME.warningLight,
  },
  cachedBannerText: { fontSize: TEXT.label, color: THEME.warningText, fontWeight: '600' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10,
    backgroundColor: THEME.page,
  },
  backBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flexGrow: 1, maxWidth: '62%', fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  purpose: { fontSize: TEXT.small, color: THEME.secondary, paddingHorizontal: 16, paddingBottom: 12 },
  newBtn: {
    flexShrink: 1, marginLeft: 8, backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 14,
  },
  newBtnText: { flexShrink: 1, textAlign: 'center', color: '#fff', fontWeight: '600', fontSize: TEXT.small },

  list: { padding: 16, paddingTop: 8, gap: 12 },

  entry: {
    backgroundColor: THEME.surface, borderRadius: RADIUS.card,
    padding: 14,
  },
  entryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  entryPlace: { flex: 1 },
  entryLocationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  entryLocation: { fontSize: TEXT.body, color: THEME.text, fontWeight: '600' },
  entryDate: { fontSize: TEXT.small, color: COLORS.accent, marginTop: 2 },
  entryActions: { flexDirection: 'row', marginTop: -10, marginRight: -10 },
  entryActionBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },

  photos: { gap: 8, marginTop: 10 },
  photo: { width: 72, height: 72, borderRadius: RADIUS.control, backgroundColor: THEME.surfaceMuted },

  excerpt: { fontSize: TEXT.small, color: THEME.paragraph, fontStyle: 'italic', marginTop: 10, lineHeight: 20 },

  badge: {
    alignSelf: 'flex-start', borderRadius: RADIUS.pill, marginTop: 8,
    paddingVertical: 3, paddingHorizontal: 10,
  },
  badgeYes: { backgroundColor: THEME.accentLight },
  badgeNo: { backgroundColor: THEME.surfaceMuted },
  badgeText: { fontSize: TEXT.label, fontWeight: '700' },
  badgeTextYes: { color: COLORS.accent },
  badgeTextNo: { color: THEME.paragraph },

  details: { marginTop: 10, gap: 6 },
  detailText: { fontSize: TEXT.small, color: THEME.paragraph, lineHeight: 19 },
  detailLabel: { fontWeight: '700', color: THEME.text },
  memories: { fontSize: TEXT.small, color: THEME.paragraph, lineHeight: 20 },

  readMore: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600', paddingTop: 14, paddingBottom: 10 },

  empty: { alignItems: 'center', paddingTop: 56, paddingHorizontal: 32 },
  emptyTitle: { fontSize: TEXT.body, color: THEME.secondary, textAlign: 'center' },
  emptyBtn: { backgroundColor: COLORS.primary, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 20, marginTop: 16 },
  emptyBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
});

export default LifeDiaryScreen;
