import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, RefreshControl, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import {
  getDestinations, initExploreItineraries, exploreTripCategories, VEHICLE_TYPES,
  loadMoreExploreItineraries, selectExploreItineraries,
  selectExploreItinerariesError, selectExploreItinerariesLoading, selectExploreItinerariesLoadingMore,
  selectExplorePage, selectExploreTotalItems, selectExploreTotalPages,
} from '@tobeatraveller/shared';
import { Ionicons } from '@expo/vector-icons';
import ItineraryCard from '../../components/ItineraryCard';
import WorldMapSection from '../../components/WorldMapSection';
import { ItineraryCardSkeleton } from '../../components/Skeleton';
import { buildSkeletonItems, FILLER_ITEM_ID, padForTwoColumns } from '../../utils/gridListHelpers';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, RADIUS, shadow, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import VehicleTypeIcon from '../../components/VehicleTypeIcon';
import { TRIP_CATEGORY_ICONS } from '../../utils/tripCategoryIcons';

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
  const loadError    = useSelector(selectExploreItinerariesError);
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
            <Ionicons name="filter-outline" size={14} color={THEME.paragraph} />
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
            <Ionicons name="search-outline" size={16} color={THEME.secondary} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('explore.searchByDestination')}
              value={search}
              onChangeText={setSearch}
              placeholderTextColor={THEME.secondary}
              autoCorrect={false}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} style={styles.clearSearch}>
                <Ionicons name="close" size={18} color={THEME.secondary} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={[styles.catChip, withVehicle && styles.catChipSelected]}
            onPress={() => setWithVehicle(prev => !prev)}
            onLongPress={() => Alert.alert(t('explore.withVehicle'), t('explore.withVehicleHint'))}
            accessibilityRole="button"
            accessibilityState={{ selected: withVehicle }}
            accessibilityHint={t('explore.withVehicleHint')}
          >
            <VehicleTypeIcon type="camper_van" color={withVehicle ? '#fff' : THEME.paragraph} />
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
              <Ionicons name={TRIP_CATEGORY_ICONS[cat.value]} size={16} color={category === cat.value ? '#fff' : THEME.paragraph} />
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
              style={styles.sortOption}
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
          loading ? null : loadError ? (
            <View style={styles.emptyState}>
              <Ionicons name="alert-circle-outline" size={36} color={THEME.secondary} />
              <Text style={styles.emptyTitle}>{t('explore.errorMsg')}</Text>
              <TouchableOpacity style={styles.emptyLinkBox} onPress={handleRefresh} accessibilityRole="button">
                <Text style={styles.emptyLink}>{t('common.retry')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="map-outline" size={36} color={THEME.secondary} />
              <Text style={styles.emptyTitle}>{t('explore.noResultsTitle')}</Text>
              {activeFilters && (
                <TouchableOpacity style={styles.emptyLinkBox} onPress={clearFilters} accessibilityRole="button">
                  <Text style={styles.emptyLink}>{t('explore.clearFiltersLink')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )
        }
        ListFooterComponent={
          loadingMore
            ? <ActivityIndicator color={COLORS.accent} style={{ marginVertical: 16 }} />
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
                  placeholderTextColor={THEME.secondary}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.rangeSep}>–</Text>
                <TextInput
                  style={[styles.rangeInput, { flex: 1 }]}
                  value={draft.budgetMax ?? ''}
                  onChangeText={v => setDraft(d => ({ ...d, budgetMax: v }))}
                  placeholder={t('common.max')}
                  placeholderTextColor={THEME.secondary}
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
                  placeholderTextColor={THEME.secondary}
                  keyboardType="number-pad"
                />
                <Text style={styles.rangeSep}>–</Text>
                <TextInput
                  style={[styles.rangeInput, { flex: 1 }]}
                  value={draft.durationMax ?? ''}
                  onChangeText={v => setDraft(d => ({ ...d, durationMax: v }))}
                  placeholder={t('common.max')}
                  placeholderTextColor={THEME.secondary}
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
                    <VehicleTypeIcon type={type} color={draft.vehicleType === type ? '#fff' : THEME.paragraph} />
                    <Text style={[styles.travelerChipText, draft.vehicleType === type && styles.travelerChipTextActive]}>
                      {t(`vehicle.types.${type}`)}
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
  container: { flex: 1, backgroundColor: THEME.page },

  header: {
    backgroundColor: THEME.page,
    paddingBottom: 10,
  },
  titleRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10,
  },
  title: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  count: { flex: 1, fontSize: TEXT.label, fontWeight: '600', color: THEME.secondary },
  filterBtn: {
    marginLeft: 'auto',
    flexDirection: 'row', alignItems: 'center', gap: 4,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 10,
    borderRadius: RADIUS.control, borderWidth: 1, borderColor: THEME.control,
    backgroundColor: THEME.surface,
  },
  filterBtnText: { fontSize: TEXT.small, color: THEME.paragraph, fontWeight: '500' },
  filterBadge: {
    backgroundColor: COLORS.accent, borderRadius: RADIUS.pill,
    width: 18, height: 18, alignItems: 'center', justifyContent: 'center',
  },
  filterBadgeText: { color: '#fff', fontSize: TEXT.label, fontWeight: '700' },

  // Modal
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: THEME.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, maxHeight: '80%',
    ...shadow(-4, 0.15, 20, 16),
  },
  modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: THEME.line, alignSelf: 'center', marginBottom: 16 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: TEXT.subsection, fontWeight: '700', color: THEME.text },
  modalClearText: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600' },
  filterLabel: { fontSize: TEXT.small, fontWeight: '600', color: THEME.paragraph, marginBottom: 8, marginTop: 12 },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // minWidth 0: on the web an input never shrinks below its own default width and pushed "Max" out of the sheet.
  rangeInput: {
    minWidth: 0,
    borderWidth: 1.5, borderColor: THEME.control, borderRadius: RADIUS.control,
    backgroundColor: THEME.surface, paddingVertical: 10, paddingHorizontal: 12,
    fontSize: TEXT.small, color: THEME.text,
  },
  rangeSep: { fontSize: TEXT.body, color: THEME.secondary },
  travelersRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  travelerChip: CHIP,
  travelerChipActive: CHIP_ON,
  travelerChipText: CHIP_TEXT,
  travelerChipTextActive: CHIP_TEXT_ON,
  applyBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center', marginTop: 20,
  },
  applyBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },

  clearBtn: {
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 10,
      },
  clearBtnText: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600' },

  searchLine: {
    flexDirection: 'row', alignItems: 'stretch', gap: 8,
    marginHorizontal: 16, marginBottom: 10,
  },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH_SIZE,
    backgroundColor: THEME.surface, borderRadius: RADIUS.control, paddingHorizontal: 12,
    borderWidth: 1.5, borderColor: THEME.control,
    flex: 1, minWidth: 0,
  },
  searchInput: {
    flex: 1, paddingVertical: 10,
    fontSize: TEXT.small, color: THEME.text,
  },
  clearSearch: { padding: 4 },

  categoriesRow: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  catChip: CHIP,
  catChipSelected: CHIP_ON,
  catLabel: CHIP_TEXT,
  catLabelSelected: CHIP_TEXT_ON,

  resultsRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16,
  },
  sortScroll: { flexGrow: 0, flexShrink: 1 },
  sortRow: { gap: 14 },
  sortOption: { minHeight: TOUCH_SIZE, justifyContent: 'center' },
  sortLabel: {
    fontSize: TEXT.small, color: THEME.secondary, fontWeight: '500',
    paddingVertical: 4, borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  sortLabelSelected: { color: THEME.text, fontWeight: '700', borderBottomColor: COLORS.accent },

  list: { padding: 16, paddingTop: 8 },
  // The list already has its own margin: the map lines up with the cards.
  mapInList: { paddingHorizontal: 0, paddingTop: 0, marginBottom: 12 },
  row: { gap: 12, marginBottom: 12 },
  gridItem: { flex: 1 },

  emptyState: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  emptyTitle: { fontSize: TEXT.body, color: THEME.secondary, textAlign: 'center', marginTop: 8 },
  emptyLinkBox: { minHeight: TOUCH_SIZE, justifyContent: 'center' },
  emptyLink: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600' },

  loadMoreBtn: {
    marginHorizontal: 16, marginVertical: 8,
    borderWidth: 1.5, borderColor: COLORS.accent,
    borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
    backgroundColor: THEME.accentLight,
  },
  loadMoreText: { color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small },
});

export default ExploreScreen;
