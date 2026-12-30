import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { initNotifications, selectNotifications } from '@tobeatraveller/shared';
import AppButton from './AppButton';
import NotificationRow from './NotificationRow';
import { PAGE_GUTTER, RADIUS, TEXT, THEME } from '../utils/styles';

const MAX_NEWS = 3;

// What happened since they were last here: the notifications they have not
// seen, as the same rows as the notifications screen. The list is only read,
// not marked as seen: that happens when they open it. On every focus, since
// the Home stays under the screens where they get read.
const HomeNews = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const notifications = useSelector(selectNotifications);

  useFocusEffect(
    useCallback(() => {
      dispatch(initNotifications());
    }, [dispatch])
  );

  const news = notifications.filter((notification) => !notification.isRead);
  if (news.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">{t('home.newsTitle')}</Text>
        <AppButton kind="link" label={t('home.seeAllNews')} onPress={() => navigation.navigate('Notifications')} />
      </View>
      {news.slice(0, MAX_NEWS).map((notification) => (
        <NotificationRow key={notification.id} notification={notification} navigation={navigation} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: PAGE_GUTTER, paddingHorizontal: 16, paddingTop: 8,
    borderRadius: RADIUS.card, overflow: 'hidden', backgroundColor: THEME.surface,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontSize: TEXT.section, fontWeight: '700', color: THEME.text },
});

export default HomeNews;
