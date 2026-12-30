import { Ionicons } from '@expo/vector-icons';
import { useMemo, useRef, useState } from 'react';
import {
  FlatList, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  filterItineraries, itineraryCategories,
  selectMe, selectMyItineraries, selectMyItinerariesError, selectMyItinerariesLoading, setUserInfoItineraries,
} from '@tobeatraveller/shared';
import ItineraryCard from '../../components/ItineraryCard';
import { ItineraryCardSkeleton } from '../../components/Skeleton';
import { buildSkeletonItems, FILLER_ITEM_ID, padForTwoColumns } from '../../utils/gridListHelpers';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { TRIP_CATEGORY_ICONS } from '../../utils/tripCategoryIcons';


const MyItinerariesScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const me = useSelector(selectMe);
  const itineraries = useSelector(selectMyItineraries);
  const loading = useSelector(selectMyItinerariesLoading);
  const loadError = useSelector(selectMyItinerariesError);
  const dispatch = useDispatch();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [visibility, setVisibility] = useState('all');
  const searchTimer = useRef(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const handleSearch = (text) => {
    setSearch(text);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(text), 300);
  };

  const filtered = useMemo(() => filterItineraries(itineraries ?? [], {
    destination: debouncedSearch,
    category,
    visibility: visibility === 'all' ? '' : visibility,
  }), [itineraries, debouncedSearch, category, visibility]);

  const hasFilters = !!(search || category || visibility !== 'all');

  // The empty screen has the button itself: never the same one twice.
  const showsEmptyAction = !loading && (loadError || (itineraries ?? []).length === 0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={t('common.back')}
          >
            <Ionicons name="chevron-back" size={24} color={THEME.text} />
          </TouchableOpacity>
          <Text style={styles.title}>{t('myItineraries.title')}</Text>
          {!showsEmptyAction && (
            <TouchableOpacity
              style={styles.newBtn}
              onPress={() => navigation.navigate('CreateItinerary')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.newBtnText}>{t('myItineraries.newBtn')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={THEME.secondary} />
          <TextInput
            style={styles.searchInput}
            placeholder={t('myItineraries.searchPlaceholder')}
            value={search}
            onChangeText={handleSearch}
            placeholderTextColor={THEME.secondary}
            autoCorrect={false}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => { setSearch(''); setDebouncedSearch(''); }}>
              <Ionicons name="close" size={18} color={THEME.secondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Visibility toggle */}
        <View style={styles.visibilityRow}>
          {[
            { val: 'all',     label: t('myItineraries.all') },
            { val: 'public',  icon: 'earth-outline', label: t('myItineraries.public') },
            { val: 'private', icon: 'lock-closed-outline', label: t('myItineraries.private') },
          ].map(opt => (
            <TouchableOpacity
              key={opt.val}
              style={[styles.visibilityBtn, visibility === opt.val && styles.visibilityBtnActive]}
              onPress={() => setVisibility(opt.val)}
            >
              {opt.icon && <Ionicons name={opt.icon} size={16} color={visibility === opt.val ? COLORS.accent : THEME.secondary} />}
              <Text style={[styles.visibilityBtnText, visibility === opt.val && styles.visibilityBtnTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Category chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {itineraryCategories.map(cat => (
            <TouchableOpacity
              key={cat.value}
              style={[styles.chip, category === cat.value && styles.chipActive]}
              onPress={() => setCategory(p => p === cat.value ? '' : cat.value)}
            >
              <Ionicons name={TRIP_CATEGORY_ICONS[cat.value]} size={16} color={category === cat.value ? '#fff' : THEME.paragraph} />
              <Text style={[styles.chipLabel, category === cat.value && styles.chipLabelActive]}>
                {t(`tripCategories.${cat.value}`)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <Text style={styles.statsText}>
            {loading ? t('myItineraries.loadingCount') : showsEmptyAction ? '' : t('myItineraries.tripCount', { filtered: filtered.length, total: (itineraries ?? []).length })}
          </Text>
          {hasFilters && (
            <TouchableOpacity onPress={() => { setSearch(''); setDebouncedSearch(''); setCategory(''); setVisibility('all'); }}>
              <Text style={styles.clearFilters}>{t('myItineraries.clearFilters')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Grid */}
      <FlatList
        data={loading && !filtered.length
          ? buildSkeletonItems()
          : padForTwoColumns(filtered)
        }
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          // Without it trips that could not be loaded read as "no trips yet", with an offer to plan the first.
          !loading && loadError ? (
            <View style={styles.empty}>
              <Text style={styles.emptySubtitle}>{t('profile.tripsLoadError')}</Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => dispatch(setUserInfoItineraries())} accessibilityRole="button">
                <Text style={styles.emptyBtnText}>{t('common.retry')}</Text>
              </TouchableOpacity>
            </View>
          ) : !loading ? (
            <View style={styles.empty}>
              {hasFilters ? (
                <>
                  <Ionicons name="search" size={36} color={THEME.secondary} />
                  <Text style={styles.emptyTitle}>{t('myItineraries.noFiltersMatch')}</Text>
                  <TouchableOpacity onPress={() => { setSearch(''); setDebouncedSearch(''); setCategory(''); setVisibility('all'); }}>
                    <Text style={styles.emptyLink}>{t('myItineraries.clearFiltersLink')}</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Ionicons name="map-outline" size={36} color={THEME.secondary} />
                  <Text style={styles.emptyTitle}>{t('myItineraries.noTripsYet')}</Text>
                  <Text style={styles.emptySubtitle}>{t('myItineraries.noTripsSubtitle')}</Text>
                  <TouchableOpacity
                    style={styles.emptyBtn}
                    onPress={() => navigation.navigate('CreateItinerary')}
                  >
                    <Text style={styles.emptyBtnText}>{t('myItineraries.planTripBtn')}</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.gridItem}>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  header: {
    backgroundColor: THEME.page,
    paddingBottom: 8,
  },
  titleRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10,
  },
  backBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flexGrow: 1, maxWidth: '62%', fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  newBtn: {
    flexShrink: 1, marginLeft: 8, backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 14,
  },
  newBtnText: { flexShrink: 1, textAlign: 'center', color: '#fff', fontWeight: '600', fontSize: TEXT.small },

  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH_SIZE,
    backgroundColor: THEME.surface, borderRadius: RADIUS.control, paddingHorizontal: 12,
    borderWidth: 1.5, borderColor: THEME.control,
    marginHorizontal: 16, marginBottom: 10,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: TEXT.small, color: THEME.text },

  visibilityRow: {
    flexDirection: 'row', gap: 8,
    paddingHorizontal: 16, paddingBottom: 10,
  },
  visibilityBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 12,
    borderRadius: RADIUS.control, borderWidth: 1.5, borderColor: THEME.control,
    backgroundColor: THEME.surface,
  },
  visibilityBtnActive: { borderColor: COLORS.accent, backgroundColor: THEME.accentLight },
  visibilityBtnText: { fontSize: TEXT.small, color: THEME.secondary, fontWeight: '600' },
  visibilityBtnTextActive: { color: COLORS.accent },

  chips: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  chip: CHIP,
  chipActive: CHIP_ON,
  chipLabel: CHIP_TEXT,
  chipLabelActive: CHIP_TEXT_ON,

  statsRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 4,
  },
  statsText: { fontSize: TEXT.label, color: THEME.secondary },
  clearFilters: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600' },

  list: { padding: 16, paddingTop: 8 },
  row: { gap: 12, marginBottom: 12 },
  gridItem: { flex: 1 },

  empty: { alignItems: 'center', paddingTop: 56, paddingHorizontal: 32 },
  emptyTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text, marginBottom: 6 },
  emptySubtitle: { fontSize: TEXT.small, color: THEME.secondary, marginBottom: 20 },
  emptyLink: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600' },
  emptyBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 32,
  },
  emptyBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
});

export default MyItinerariesScreen;
