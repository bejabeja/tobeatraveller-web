import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, RefreshControl,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { getUserFavorites, selectIsAuthenticated } from '@tobeatraveller/shared';
import ItineraryCard from '../../components/ItineraryCard';
import { ItineraryCardSkeleton } from '../../components/Skeleton';
import { buildSkeletonItems, FILLER_ITEM_ID, padForTwoColumns } from '../../utils/gridListHelpers';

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
          <Text style={styles.unauthEmoji}>🔖</Text>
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
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#B5501B" />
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
            <Text style={styles.emptyEmoji}>🔖</Text>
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
  container: { flex: 1, backgroundColor: '#f8fafc' },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14,
    backgroundColor: '#f8fafc',
  },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#111827' },
  headerCount: {
    fontSize: 13, fontWeight: '600', color: '#B5501B',
    backgroundColor: '#FFF0E8', borderRadius: 999,
    paddingVertical: 2, paddingHorizontal: 8,
  },

  list: { paddingHorizontal: 12, paddingTop: 4 },
  row: { gap: 12, marginBottom: 12 },
  cardWrapper: { flex: 1 },
  cardWrapperHalf: { flex: 0, width: '47.5%' },

  emptyState: {
    alignItems: 'center', paddingTop: 60, paddingHorizontal: 32,
  },
  emptyEmoji: { fontSize: 48, marginBottom: 16 },
  emptyAction: { marginTop: 20, backgroundColor: '#B5501B', borderRadius: 999, paddingVertical: 11, paddingHorizontal: 28 },
  emptyActionText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center', lineHeight: 21 },

  unauthCenter: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 32, paddingBottom: 60,
  },
  unauthEmoji: { fontSize: 52, marginBottom: 16 },
  unauthTitle: { fontSize: 20, fontWeight: '800', color: '#111827', marginBottom: 8 },
  unauthSubtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center', lineHeight: 21, marginBottom: 28 },
  signInBtn: {
    backgroundColor: '#B5501B', borderRadius: 999,
    paddingVertical: 13, paddingHorizontal: 40, marginBottom: 14,
  },
  signInBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  createLink: { fontSize: 14, color: '#6b7280' },
  createLinkAccent: { color: '#B5501B', fontWeight: '600' },
});

export default SavedScreen;
