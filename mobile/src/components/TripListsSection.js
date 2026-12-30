import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { getPackingLists, isNetworkError, listsForTrip, selectAuthUser } from '@tobeatraveller/shared';
import { usePackingListProgress } from '../hooks/usePackingListProgress';
import { cacheGet, packingListsCacheKey } from '../utils/offlineCache';
import AppButton from './AppButton';
import { RADIUS, TEXT, THEME } from '../utils/styles';

// The owner's packing lists for this trip, and a way to start one for it.
// Nobody else sees them: they're private.
const TripListsSection = ({ itineraryId, navigation }) => {
  const { t } = useTranslation();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const authUser = useSelector(selectAuthUser);
  const [lists, setLists] = useState(null);
  const progressOf = usePackingListProgress(lists);

  // Asked again on coming back, since a list may have been made for it
  // meanwhile. Offline, the lists last loaded on the lists screen are used.
  useFocusEffect(useCallback(() => {
    getPackingLists()
      .then(({ lists: all }) => setLists(listsForTrip(all, itineraryId)))
      .catch(async (err) => {
        const cached = isNetworkError(err) ? await cacheGet(packingListsCacheKey(authUser?.id)) : null;
        setLists(current => (cached ? listsForTrip(cached.lists, itineraryId) : current ?? []));
      });
  }, [itineraryId]));

  if (lists === null) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">{p('tripLists')}</Text>
      {lists.length === 0 && <Text style={styles.hint}>{p('tripListsHint')}</Text>}
      {lists.map((list) => {
        const { itemCount, checkedCount } = progressOf(list);
        return (
          <TouchableOpacity
            key={list.id}
            style={styles.item}
            onPress={() => navigation.navigate('PackingList', { listId: list.id, name: list.name, itinerary: list.itinerary })}
            accessibilityRole="button"
          >
            <Ionicons name="briefcase-outline" size={20} color={THEME.paragraph} />
            <View style={styles.itemText}>
              <Text style={styles.itemName}>{list.name}</Text>
              <Text style={styles.itemMeta}>
                {itemCount === 0 ? p('listEmpty') : p('listProgress', { checked: checkedCount, total: itemCount })}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={THEME.secondary} />
          </TouchableOpacity>
        );
      })}
      <AppButton
        kind="outline"
        icon="add"
        style={styles.newBtn}
        label={p('newListForTrip')}
        onPress={() => navigation.navigate('PackingChecklist', { forTripId: itineraryId })}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  section: { gap: 8 },
  title: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text, marginBottom: 4 },
  hint: { fontSize: TEXT.small, lineHeight: 21, color: THEME.secondary },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.card, backgroundColor: THEME.surface },
  itemText: { flex: 1 },
  itemName: { fontSize: TEXT.body, fontWeight: '600', color: THEME.text },
  itemMeta: { fontSize: TEXT.small, color: THEME.secondary, marginTop: 2 },
  newBtn: { alignSelf: 'flex-start' },
});

export default TripListsSection;
