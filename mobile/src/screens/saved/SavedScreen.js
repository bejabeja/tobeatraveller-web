import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import {
  FlatList, RefreshControl,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { getUserFavorites, selectIsAuthenticated } from '@tobeatraveller/shared';
import ItineraryCard from '../../components/ItineraryCard';
import { ItineraryCardSkeleton } from '../../components/Skeleton';
import { buildSkeletonItems, FILLER_ITEM_ID, padForTwoColumns } from '../../utils/gridListHelpers';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { Ionicons } from '@expo/vector-icons';

const SavedScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  const [itineraries, setItineraries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // A failed load keeps the trips already shown: emptying them said "nothing saved yet", which was not true.
  const fetchFavorites = async () => {
    try {
      const data = await getUserFavorites();
      setItineraries(Array.isArray(data) ? data : []);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  };

  // Initial load
  useEffect(() => {
    if (!isAuthenticated) { setLoading(false); return; }
    fetchFavorites().finally(() => setLoading(false));
  }, [isAuthenticated]);

  // Refresh when tab is focused (e.g. after unfavoriting from ItineraryScreen)
  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) fetchFavorites();
    }, [isAuthenticated])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchFavorites();
    setRefreshing(false);
  };

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Header t={t} />
        <View style={styles.unauthCenter}>
          <Ionicons name="bookmark-outline" size={36} color={THEME.secondary} />
          <Text style={styles.unauthTitle}>{t('favorites.saveTripsYouLove')}</Text>
          <Text style={styles.unauthSubtitle}>
            {t('favorites.signInToBookmark')}
          </Text>
          <TouchableOpacity style={styles.signInBtn} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.signInBtnText}>{t('favorites.signIn')}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Register')}>
            <Text style={styles.createLink}>{t('auth.noAccount')} <Text style={styles.createLinkAccent}>{t('auth.createAccountLink')}</Text></Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Skeletons injected into FlatList data when loading

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Header count={itineraries.length} t={t} />
      <FlatList
        data={loading && !itineraries.length
          ? buildSkeletonItems()
          : padForTwoColumns(itineraries)
        }
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={loadFailed ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptySubtitle}>{t('favorites.errorMsg')}</Text>
            <TouchableOpacity style={styles.emptyAction} onPress={handleRefresh} accessibilityRole="button">
              <Text style={styles.emptyActionText}>{t('common.retry')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="bookmark-outline" size={36} color={THEME.secondary} />
            <Text style={styles.emptyTitle}>{t('favorites.noSavedTrips')}</Text>
            <Text style={styles.emptySubtitle}>
              {t('favorites.noSavedTripsDesc')}
            </Text>
            <TouchableOpacity style={styles.emptyAction} onPress={() => navigation.navigate('Explore')} accessibilityRole="button">
              <Text style={styles.emptyActionText}>{t('nav.explore')}</Text>
            </TouchableOpacity>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.cardWrapper}>
            {item._skeleton ? <ItineraryCardSkeleton />
              : item.id === FILLER_ITEM_ID ? null
              : <ItineraryCard itinerary={item} onPress={() => navigation.navigate('Itinerary', { id: item.id })} />
            }
          </View>
        )}
      />
    </View>
  );
};

const Header = ({ count, t }) => (
  <View style={styles.header}>
    <Text style={styles.headerTitle}>{t('favorites.title')}</Text>
    {count > 0 && <Text style={styles.headerCount}>{count}</Text>}
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14,
    backgroundColor: THEME.page,
  },
  headerTitle: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  headerCount: {
    fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent,
    backgroundColor: THEME.accentLight, borderRadius: RADIUS.pill,
    paddingVertical: 2, paddingHorizontal: 8,
  },

  list: { paddingHorizontal: 12, paddingTop: 4 },
  row: { gap: 12, marginBottom: 12 },
  cardWrapper: { flex: 1 },

  emptyState: {
    alignItems: 'center', paddingTop: 60, paddingHorizontal: 32,
  },
  emptyAction: { marginTop: 20, backgroundColor: COLORS.accent, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 28 },
  emptyActionText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
  emptyTitle: { fontSize: TEXT.subsection, fontWeight: '700', color: THEME.text, marginBottom: 8 },
  emptySubtitle: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 21 },

  unauthCenter: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 32, paddingBottom: 60,
  },
  unauthTitle: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text, marginBottom: 8 },
  unauthSubtitle: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 21, marginBottom: 28 },
  signInBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 40, marginBottom: 14,
  },
  signInBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },
  createLink: { fontSize: TEXT.small, color: THEME.secondary },
  createLinkAccent: { color: COLORS.accent, fontWeight: '600' },
});

export default SavedScreen;
