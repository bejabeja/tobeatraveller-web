import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text,
  TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  loadMoreNotifications, openNotifications,
  selectNotifications, selectNotificationsError, selectNotificationsLoading,
  selectNotificationsLoadingMore, selectNotificationsPage, selectNotificationsTotalPages,
} from '@tobeatraveller/shared';
import NotificationRow from '../../components/NotificationRow';
import { NotificationRowSkeleton } from '../../components/Skeleton';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';


const NotificationsScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const notifications = useSelector(selectNotifications);
  const loading = useSelector(selectNotificationsLoading);
  const loadingMore = useSelector(selectNotificationsLoadingMore);
  const error = useSelector(selectNotificationsError);
  const page = useSelector(selectNotificationsPage);
  const totalPages = useSelector(selectNotificationsTotalPages);

  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    dispatch(openNotifications());
  }, [dispatch]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await dispatch(openNotifications());
    setRefreshing(false);
  };

  // Marked as seen on opening, but still shown apart for this visit: what
  // was new is what you came to see. The headings are rows of the list.
  const fresh = notifications.filter(n => !n.isRead);
  const earlier = notifications.filter(n => n.isRead);
  const rows = fresh.length > 0
    ? [{ id: 'heading-new', heading: t('notifications.new') }, ...fresh,
      ...(earlier.length > 0 ? [{ id: 'heading-earlier', heading: t('notifications.earlier') }, ...earlier] : [])]
    : earlier;

  const handleLoadMore = () => {
    if (loadingMore || page >= totalPages) return;
    dispatch(loadMoreNotifications(page + 1));
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.back}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('notifications.title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading && !refreshing ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
          {Array.from({ length: 8 }, (_, i) => <NotificationRowSkeleton key={i} />)}
        </View>
      ) : error ? (
        <View style={styles.empty}>
          <Ionicons name="alert-circle-outline" size={36} color={THEME.secondary} />
          <Text style={styles.emptyTitle}>{t('notifications.errorMsg')}</Text>
          <TouchableOpacity style={styles.actionBtn} onPress={() => dispatch(openNotifications())}>
            <Text style={styles.actionBtnText}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="notifications-outline" size={36} color={THEME.secondary} />
          <Text style={styles.emptyTitle}>{t('notifications.noNotifications')}</Text>
          <Text style={styles.emptySub}>
            {t('notifications.noNotificationsDesc')}
          </Text>
          <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Community')} accessibilityRole="button">
            <Text style={styles.actionBtnText}>{t('home.seePeople')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loadingMore ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={COLORS.accent} />
          ) : null}
          renderItem={({ item: n }) => n.heading ? (
            <Text style={styles.groupTitle} accessibilityRole="header">{n.heading}</Text>
          ) : (
            <NotificationRow notification={n} navigation={navigation} />
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14,
    backgroundColor: THEME.page,
  },
  back: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },

  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 },

  groupTitle: {
    marginTop: 12, marginBottom: 6, fontSize: TEXT.label, fontWeight: '700',
    letterSpacing: 0.5, textTransform: 'uppercase', color: THEME.secondary,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  emptyTitle: { fontSize: TEXT.card, fontWeight: '700', color: THEME.text, textAlign: 'center' },
  emptySub: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 20 },

  actionBtn: {
    marginTop: 8, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 20,
    borderRadius: RADIUS.control, borderWidth: 1, borderColor: COLORS.accent,
  },
  actionBtnText: { color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small },
});

export default NotificationsScreen;
