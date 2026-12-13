import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, RefreshControl, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import {
  getDestinations, initExploreItineraries, exploreTripCategories, VEHICLE_TYPE_EMOJI, VEHICLE_TYPES,
  loadMoreExploreItineraries, selectExploreItineraries,
  selectExploreItinerariesLoading, selectExploreItinerariesLoadingMore,
  selectExplorePage, selectExploreTotalItems, selectExploreTotalPages,
} from '@tobeatraveller/shared';
import { Ionicons } from '@expo/vector-icons';
import ItineraryCard from '../../components/ItineraryCard';
import WorldMapSection from '../../components/WorldMapSection';
import { ItineraryCardSkeleton } from '../../components/Skeleton';
import { buildSkeletonItems, FILLER_ITEM_ID, padForTwoColumns } from '../../utils/gridListHelpers';
import { COLORS, shadow } from '../../utils/styles';

const CATEGORY_EMOJI = {
  adventure:'🧗', relax:'🧘', culture:'🏛',
  family:'👨‍👩‍👧', backpacking:'🎒', wellness:'🌿',
  gastronomic:'🍽', sport:'⚽', other:'📍',
};
const DEFAULT_SORT = 'featured';

const ExploreScreen = ({ navigation, route }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();

  const SORT_OPTIONS = [
    { value: 'featured',  label: t('explore.featured') },
    { value: 'recent',    label: t('explore.recent') },
    { value: 'liked',     label: t('explore.liked') },
    { value: 'commented', label: t('explore.discussed') },
    { value: 'cheapest',  label: t('explore.cheapest') },
  ];

  const TRAVELERS_OPTIONS = [
    { value: 'solo',   label: t('explore.solo') },
    { value: 'couple', label: t('explore.couple') },
    { value: 'group',  label: t('explore.group') },
    { value: 'large',  label: t('explore.large') },
  ];

  const itineraries  = useSelector(selectExploreItineraries);
  const loading      = useSelector(selectExploreItinerariesLoading);
  const loadingMore  = useSelector(selectExploreItinerariesLoadingMore);
  const totalItems   = useSelector(selectExploreTotalItems);
  const totalPages   = useSelector(selectExploreTotalPages);
  const currentPage  = useSelector(selectExplorePage);

  const [search, setSearch]           = useState(route?.params?.destination ?? '');
  const [category, setCategory]       = useState('');
  const [withVehicle, setWithVehicle]   = useState(false);
  const [sortBy, setSortBy]           = useState(DEFAULT_SORT);
  const [showFilters, setShowFilters] = useState(false);
  // Advanced filters
  const [budgetMin, setBudgetMin]         = useState('');
  const [budgetMax, setBudgetMax]         = useState('');
  const [durationMin, setDurationMin]     = useState('');
  const [durationMax, setDurationMax]     = useState('');
  const [travelersCount, setTravelersCount] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  // Draft state (edited inside modal, applied on "Apply")
  const [draft, setDraft] = useState({});

  const searchTimer = useRef(null);
  const [destinations, setDestinations] = useState([]);

  useEffect(() => {
    getDestinations().then(setDestinations).catch(() => {});
  }, []);

  // A destination picked on the map of the Home arrives as a parameter, and this screen stays
  // mounted as a tab: only the first one would be read from the initial state.
  // `requestedAt` tells a new request for the same destination (after clearing the search) from the old one.
  const destinationParam = route?.params?.destination;
  const requestedAt = route?.params?.requestedAt;
  useEffect(() => {
    if (destinationParam) setSearch(destinationParam);
  }, [destinationParam, requestedAt]);
  const hasMore = currentPage < totalPages;
  const advancedCount = [budgetMin, budgetMax, durationMin, durationMax, travelersCount, vehicleType].filter(Boolean).length;
  const activeFilters = !!(search || category || withVehicle || advancedCount);

  const buildFilters = () => ({
    destination: search, category, sortBy, withVehicle: withVehicle ? 'true' : '',
    budgetMin, budgetMax, durationMin, durationMax, travelersCount, vehicleType,
  });

  // Debounced fetch on filter changes
  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      dispatch(initExploreItineraries({ page: 1, ...buildFilters() }));
    }, search ? 400 : 0);
    return () => clearTimeout(searchTimer.current);
  }, [search, category, withVehicle, sortBy, budgetMin, budgetMax, durationMin, durationMax, travelersCount, vehicleType]);

  const handleLoadMore = () => {
    if (hasMore && !loadingMore) {
      dispatch(loadMoreExploreItineraries({ page: currentPage + 1, ...buildFilters() })).then((loaded) => {
        if (!loaded) Alert.alert(t('errors.somethingWrong'), t('explore.loadMoreError'));
      });
    }
  };

  const handleRefresh = () => {
    dispatch(initExploreItineraries({ page: 1, ...buildFilters() }));
  };

  const clearFilters = () => {
    setSearch(''); setCategory(''); setWithVehicle(false); setSortBy(DEFAULT_SORT);
    setBudgetMin(''); setBudgetMax('');
    setDurationMin(''); setDurationMax('');
    setTravelersCount('');
    setVehicleType('');
  };

  const openFilters = () => {
    setDraft({ budgetMin, budgetMax, durationMin, durationMax, travelersCount, vehicleType });
    setShowFilters(true);
  };

  const applyFilters = () => {
    setBudgetMin(draft.budgetMin ?? '');
    setBudgetMax(draft.budgetMax ?? '');
    setDurationMin(draft.durationMin ?? '');
    setDurationMax(draft.durationMax ?? '');
    setTravelersCount(draft.travelersCount ?? '');
    setVehicleType(draft.vehicleType ?? '');
    setShowFilters(false);
  };

  const clearAdvanced = () => {
    setDraft({ budgetMin: '', budgetMax: '', durationMin: '', durationMax: '', travelersCount: '', vehicleType: '' });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{t('explore.title')}</Text>
          <TouchableOpacity onPress={openFilters} style={styles.filterBtn}>
            <Ionicons name="filter-outline" size={14} color="#374151" />
            <Text style={styles.filterBtnText}>{t('explore.filters')}</Text>
            {advancedCount > 0 && (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{advancedCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          {activeFilters && (
            <TouchableOpacity onPress={clearFilters} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>{t('explore.clearFilters')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Search */}
        <View style={styles.searchLine}>
          <View style={styles.searchRow}>
            <Ionicons name="search-outline" size={16} color="#9ca3af" />
            <TextInput
              style={styles.searchInput}
              placeholder={t('explore.searchByDestination')}
              value={search}
              onChangeText={setSearch}
              placeholderTextColor="#6b7280"
              autoCorrect={false}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} style={styles.clearSearch}>
                <Text style={styles.clearSearchText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={[styles.catChip, styles.vanChip, withVehicle && styles.catChipSelected]}
            onPress={() => setWithVehicle(prev => !prev)}
            onLongPress={() => Alert.alert(t('explore.withVehicle'), t('explore.withVehicleHint'))}
            accessibilityRole="button"
            accessibilityState={{ selected: withVehicle }}
            accessibilityHint={t('explore.withVehicleHint')}
          >
            <Text style={styles.catEmoji}>🚐</Text>
            <Text style={[styles.catLabel, withVehicle && styles.catLabelSelected]}>{t('explore.withVehicle')}</Text>
          </TouchableOpacity>
        </View>

        {/* Category chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesRow}
        >
          {exploreTripCategories.filter(c => c.value !== 'other').map(cat => (
            <TouchableOpacity
              key={cat.value}
              style={[styles.catChip, category === cat.value && styles.catChipSelected]}
              onPress={() => setCategory(prev => prev === cat.value ? '' : cat.value)}
              onLongPress={() => Alert.alert(t(`tripCategories.${cat.value}`), t(`createExperience.catDetails.${cat.value}`))}
            >
              <Text style={styles.catEmoji}>{CATEGORY_EMOJI[cat.value]}</Text>
              <Text style={[styles.catLabel, category === cat.value && styles.catLabelSelected]}>
                {t(`tripCategories.${cat.value}`)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

      </View>

      {/* Count and sort: they describe the results, not the filters above */}
      <View style={styles.resultsRow}>
        <Text style={styles.count}>
          {!loading && totalItems > 0 ? t('community.trips', { count: totalItems }) : ''}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.sortScroll}
          contentContainerStyle={styles.sortRow}
        >
          {SORT_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt.value}
              onPress={() => setSortBy(opt.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: sortBy === opt.value }}
            >
              <Text style={[styles.sortLabel, sortBy === opt.value && styles.sortLabelSelected]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Results */}
      <FlatList
        data={loading && !(itineraries ?? []).length
          ? buildSkeletonItems()
          : padForTwoColumns(itineraries ?? [])}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={loading && !loadingMore && (itineraries?.length ?? 0) === 0}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
          />
        }
        // The way in by place, for whoever has not searched yet; out of the way once they do.
        ListHeaderComponent={!activeFilters && destinations.length > 0 ? (
          <WorldMapSection destinations={destinations} onSelectDestination={setSearch} style={styles.mapInList} showHeader={false} />
        ) : null}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🗺️</Text>
              <Text style={styles.emptyTitle}>{t('explore.noResultsTitle')}</Text>
              {activeFilters && (
                <TouchableOpacity onPress={clearFilters}>
                  <Text style={styles.emptyLink}>{t('explore.clearFiltersLink')}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null
        }
        ListFooterComponent={
          loadingMore
            ? <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 16 }} />
            : hasMore
              ? (
                <TouchableOpacity style={styles.loadMoreBtn} onPress={handleLoadMore}>
                  <Text style={styles.loadMoreText}>{t('common.loadMore')}</Text>
                </TouchableOpacity>
              )
              : null
        }
        renderItem={({ item }) => (
          <View style={styles.gridItem}>
            {item._skeleton
              ? <ItineraryCardSkeleton />
              : item.id === FILLER_ITEM_ID
                ? null
                : <ItineraryCard
                    itinerary={item}
                    onPress={() => navigation.navigate('Itinerary', { id: item.id })}
                  />
            }
          </View>
        )}
      />

      {/* Advanced filters modal */}
      <Modal visible={showFilters} animationType="slide" transparent onRequestClose={() => setShowFilters(false)}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('explore.filters')}</Text>
              <TouchableOpacity onPress={clearAdvanced}>
                <Text style={styles.modalClearText}>{t('explore.clearAdvanced')}</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Budget */}
              <Text style={styles.filterLabel}>{t('explore.budget')}</Text>
              <View style={styles.rangeRow}>
                <TextInput
                  style={[styles.rangeInput, { flex: 1 }]}
                  value={draft.budgetMin ?? ''}
                  onChangeText={v => setDraft(d => ({ ...d, budgetMin: v }))}
                  placeholder={t('common.min')}
                  placeholderTextColor="#6b7280"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.rangeSep}>–</Text>
                <TextInput
                  style={[styles.rangeInput, { flex: 1 }]}
                  value={draft.budgetMax ?? ''}
                  onChangeText={v => setDraft(d => ({ ...d, budgetMax: v }))}
                  placeholder={t('common.max')}
                  placeholderTextColor="#6b7280"
                  keyboardType="decimal-pad"
                />
              </View>

              {/* Duration */}
              <Text style={styles.filterLabel}>{t('explore.duration')}</Text>
              <View style={styles.rangeRow}>
                <TextInput
                  style={[styles.rangeInput, { flex: 1 }]}
                  value={draft.durationMin ?? ''}
                  onChangeText={v => setDraft(d => ({ ...d, durationMin: v }))}
                  placeholder={t('common.min')}
                  placeholderTextColor="#6b7280"
                  keyboardType="number-pad"
                />
                <Text style={styles.rangeSep}>–</Text>
                <TextInput
                  style={[styles.rangeInput, { flex: 1 }]}
                  value={draft.durationMax ?? ''}
                  onChangeText={v => setDraft(d => ({ ...d, durationMax: v }))}
                  placeholder={t('common.max')}
                  placeholderTextColor="#6b7280"
                  keyboardType="number-pad"
                />
              </View>

              {/* Travelers */}
              <Text style={styles.filterLabel}>{t('explore.travelers')}</Text>
              <View style={styles.travelersRow}>
                {TRAVELERS_OPTIONS.map(opt => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.travelerChip, draft.travelersCount === opt.value && styles.travelerChipActive]}
                    onPress={() => setDraft(d => ({ ...d, travelersCount: d.travelersCount === opt.value ? '' : opt.value }))}
                  >
                    <Text style={[styles.travelerChipText, draft.travelersCount === opt.value && styles.travelerChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterLabel}>{t('explore.vehicleTypeFilter')}</Text>
              <View style={styles.travelersRow}>
                {VEHICLE_TYPES.map(type => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.travelerChip, draft.vehicleType === type && styles.travelerChipActive]}
                    onPress={() => setDraft(d => ({ ...d, vehicleType: d.vehicleType === type ? '' : type }))}
                    accessibilityRole="button"
                    accessibilityState={{ selected: draft.vehicleType === type }}
                  >
                    <Text style={[styles.travelerChipText, draft.vehicleType === type && styles.travelerChipTextActive]}>
                      {VEHICLE_TYPE_EMOJI[type]} {t(`vehicle.types.${type}`)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.applyBtn} onPress={applyFilters}>
              <Text style={styles.applyBtnText}>{t('explore.applyFilters')}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
    paddingBottom: 10,
    ...shadow(2, 0.05, 6, 2),
  },
  titleRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10,
  },
  title: { fontSize: 22, fontWeight: '800', color: '#111827' },
  count: { flex: 1, fontSize: 12, fontWeight: '600', color: '#6b7280' },
  filterBtn: {
    marginLeft: 'auto',
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingVertical: 5, paddingHorizontal: 10,
    borderRadius: 999, borderWidth: 1, borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  filterBtnText: { fontSize: 13, color: '#374151', fontWeight: '500' },
  filterBadge: {
    backgroundColor: COLORS.primary, borderRadius: 999,
    width: 18, height: 18, alignItems: 'center', justifyContent: 'center',
  },
  filterBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  // Modal
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, maxHeight: '80%',
    ...shadow(-4, 0.15, 20, 16),
  },
  modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 16 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  modalClearText: { fontSize: 14, color: '#dc2626', fontWeight: '600' },
  filterLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8, marginTop: 12 },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // minWidth 0: on the web an input never shrinks below its own default width and pushed "Max" out of the sheet.
  rangeInput: {
    minWidth: 0,
    borderWidth: 1.5, borderColor: '#dde3ec', borderRadius: 10,
    backgroundColor: '#f7f9fc', paddingVertical: 10, paddingHorizontal: 12,
    fontSize: 14, color: '#111827',
  },
  rangeSep: { fontSize: 16, color: '#6b7280' },
  travelersRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  travelerChip: {
    paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999,
    borderWidth: 1.5, borderColor: '#e5e7eb', backgroundColor: '#f9fafb',
  },
  travelerChipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.bgLight },
  travelerChipText: { fontSize: 13, color: '#6b7280', fontWeight: '500' },
  travelerChipTextActive: { color: COLORS.primary, fontWeight: '600' },
  applyBtn: {
    backgroundColor: COLORS.primary, borderRadius: 999,
    paddingVertical: 14, alignItems: 'center', marginTop: 20,
  },
  applyBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  clearBtn: {
    paddingVertical: 4, paddingHorizontal: 10,
    backgroundColor: '#fef2f2', borderRadius: 999,
    borderWidth: 1, borderColor: '#fecaca',
  },
  clearBtnText: { fontSize: 12, color: '#dc2626', fontWeight: '600' },

  searchLine: {
    flexDirection: 'row', alignItems: 'stretch', gap: 8,
    marginHorizontal: 16, marginBottom: 10,
  },
  searchRow: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#f3f4f6', borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1, paddingVertical: 10,
    fontSize: 14, color: '#111827',
  },
  clearSearch: { padding: 4 },
  clearSearchText: { color: '#6b7280', fontSize: 13 },

  categoriesRow: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  catChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingVertical: 6, paddingHorizontal: 11,
    borderRadius: 999, borderWidth: 1.5, borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  catChipSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.bgLight },
  vanChip: { paddingVertical: 0, paddingHorizontal: 12 },
  catEmoji: { fontSize: 13 },
  catLabel: { fontSize: 12, color: '#6b7280', fontWeight: '500' },
  catLabelSelected: { color: COLORS.primary, fontWeight: '600' },

  resultsRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingTop: 10,
  },
  sortScroll: { flexGrow: 0, flexShrink: 1 },
  sortRow: { gap: 14 },
  sortLabel: {
    fontSize: 12, color: '#6b7280', fontWeight: '500',
    paddingVertical: 3, borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  sortLabelSelected: { color: '#111827', fontWeight: '700', borderBottomColor: COLORS.primary },

  list: { padding: 12 },
  // The list already has its own margin: the map lines up with the cards.
  mapInList: { paddingHorizontal: 0, paddingTop: 0, marginBottom: 12 },
  row: { gap: 12, marginBottom: 12 },
  gridItem: { flex: 1 },
  gridItemHalf: { flex: 0, width: '47.5%' },

  emptyState: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  emptyEmoji: { fontSize: 40, marginBottom: 12 },
  emptyTitle: { fontSize: 15, color: '#6b7280', marginBottom: 8 },
  emptyLink: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },

  loadMoreBtn: {
    marginHorizontal: 16, marginVertical: 8,
    borderWidth: 1.5, borderColor: COLORS.primary,
    borderRadius: 10, paddingVertical: 11, alignItems: 'center',
    backgroundColor: COLORS.bgLight,
  },
  loadMoreText: { color: COLORS.primary, fontWeight: '600', fontSize: 14 },
});

export default ExploreScreen;
