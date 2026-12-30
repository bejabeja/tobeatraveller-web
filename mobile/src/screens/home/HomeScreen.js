import { useEffect, useState } from 'react';
import {
  Image, RefreshControl, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  getDestinations,
  initFeaturedItineraries, initFeaturedUsers, initFeed,
  selectFeaturedItineraries, selectFeaturedItinerariesLanguage, selectFeaturedItinerariesLoading,
  selectFeaturedUsers, selectFeaturedUsersLoading,
  selectFeed, selectFeedFailed, selectFeedLoading,
  greetingName, HOME_TABS, initNotifications, refreshUnreadCount, selectAuthUser, selectIsAuthenticated, selectMe, selectUnreadCount,
} from '@tobeatraveller/shared';
import { EmailVerificationBanner } from '../../components/EmailVerificationBanner';
import AppButton from '../../components/AppButton';
import ItineraryCard from '../../components/ItineraryCard';
import NextTripCard from '../../components/NextTripCard';
import VanToday from '../../components/VanToday';
import HomeNews from '../../components/HomeNews';
import AccountMenuButton from '../../components/AccountMenuButton';
import WorldMapSection from '../../components/WorldMapSection';
import { ItineraryCardSkeleton, UserAvatarSkeleton } from '../../components/Skeleton';
import { COLORS, PAGE_GUTTER, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

const HomeScreen = ({ navigation }) => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const [destinations, setDestinations] = useState([]);
  // Home opens on discovering: the people they follow are one tab away.
  const [chosenTab, setChosenTab] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const itineraries = useSelector(selectFeaturedItineraries);
  const itinerariesLoading = useSelector(selectFeaturedItinerariesLoading);
  const itinerariesLanguage = useSelector(selectFeaturedItinerariesLanguage);
  const users = useSelector(selectFeaturedUsers);
  const usersLoading = useSelector(selectFeaturedUsersLoading);
  const feed = useSelector(selectFeed);
  const feedLoading = useSelector(selectFeedLoading);
  const feedFailed = useSelector(selectFeedFailed);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const unreadCount = useSelector(selectUnreadCount);
  const me = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);

  // Asked again in a new language: the official routes come translated.
  useEffect(() => {
    if (!itineraries?.length || itinerariesLanguage !== i18n.language) dispatch(initFeaturedItineraries());
    // Only on arriving and on a new language: the list itself changing must not ask for it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, i18n.language]);

  // The map is for whoever has not signed in; the others have it in Explore.
  useEffect(() => {
    if (!isAuthenticated) getDestinations().then(setDestinations).catch(() => {});
  }, [isAuthenticated]);

  // Asked again on signing in or out: signed in, it leaves out who they follow.
  useEffect(() => {
    dispatch(initFeaturedUsers());
  }, [isAuthenticated, dispatch]);

  useEffect(() => {
    if (!isAuthenticated) return;
    dispatch(initFeed(1));
  }, [isAuthenticated, dispatch]);

  const followsSomeone = me?.followingListIds?.length > 0;
  const tab = chosenTab ?? HOME_TABS.DISCOVER;

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([
      dispatch(initFeaturedItineraries()),
      dispatch(initFeaturedUsers()),
      isAuthenticated ? dispatch(initFeed(1)) : null,
      isAuthenticated ? dispatch(refreshUnreadCount()) : null,
      isAuthenticated ? dispatch(initNotifications()) : null,
    ]);
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.accent} />}
    >
      <View style={styles.greeting}>
        <Text style={styles.greetingTitle} accessibilityRole="header">
          {isAuthenticated
            ? t('home.heroGreeting', { username: greetingName({ name: me?.name, username: me?.username ?? authUser?.username }) })
            : t('home.heroTitle')}
        </Text>
        <View style={styles.greetingActions}>
          {isAuthenticated && (
            <TouchableOpacity
              style={styles.bell}
              onPress={() => navigation.navigate('Notifications')}
              accessibilityRole="button"
              accessibilityLabel={unreadCount > 0 ? `${t('nav.notifications')}, ${t('notifications.newCount', { count: unreadCount })}` : t('nav.notifications')}
            >
              <Ionicons name="notifications-outline" size={24} color={THEME.text} />
              {unreadCount > 0 && <View style={styles.bellDot} />}
            </TouchableOpacity>
          )}
          <AccountMenuButton navigation={navigation} color={THEME.text} style={styles.bell} isGuest={!isAuthenticated} />
        </View>
      </View>

      {isAuthenticated ? <NextTripCard navigation={navigation} /> : (
        <View style={styles.pitch}>
          <Text style={styles.pitchText}>{t('home.heroSubtitle')}</Text>
          <AppButton label={t('nav.createAccountBtn')} onPress={() => navigation.navigate('Register')} />
          <AppButton kind="outline" label={t('nav.login')} onPress={() => navigation.navigate('Login')} />
        </View>
      )}

      {isAuthenticated && <EmailVerificationBanner />}

      {/* The day on the road starts from what the van needs. */}
      {isAuthenticated && me && <VanToday navigation={navigation} userId={me.id} />}

      {isAuthenticated && <HomeNews navigation={navigation} />}

      {/* Right above the trips they choose between, not up in the header, far from what they change. */}
      {isAuthenticated && (
        <View style={styles.tabs} accessibilityRole="tablist">
          <TouchableOpacity
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === HOME_TABS.DISCOVER }}
            style={[styles.tab, tab === HOME_TABS.DISCOVER && styles.tabActive]}
            onPress={() => setChosenTab(HOME_TABS.DISCOVER)}
          >
            <Text style={[styles.tabText, tab === HOME_TABS.DISCOVER && styles.tabTextActive]}>{t('home.tabDiscover')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === HOME_TABS.FOLLOWING }}
            style={[styles.tab, tab === HOME_TABS.FOLLOWING && styles.tabActive]}
            onPress={() => setChosenTab(HOME_TABS.FOLLOWING)}
          >
            <Text style={[styles.tabText, tab === HOME_TABS.FOLLOWING && styles.tabTextActive]}>{t('home.tabFollowing')}</Text>
          </TouchableOpacity>
        </View>
      )}


      {/* Following feed */}
      {isAuthenticated && tab === HOME_TABS.FOLLOWING && (
        <View style={styles.section}>
          {feedLoading ? (
            <View style={styles.grid}>
              {Array.from({ length: 4 }, (_, i) => (
                <View key={`sk-${i}`} style={styles.gridItem}><ItineraryCardSkeleton /></View>
              ))}
            </View>
          ) : feed.length === 0 && feedFailed ? (
            <View style={styles.feedEmpty}>
              <Text style={styles.feedEmptyTitle}>{t('explore.errorMsg')}</Text>
              <AppButton kind="outline" label={t('common.retry')} onPress={() => dispatch(initFeed(1))} />
            </View>
          ) : feed.length === 0 ? (
            <View style={styles.feedEmpty}>
              <Ionicons name="person-add-outline" size={28} color={THEME.paragraph} />
              <Text style={styles.feedEmptyTitle}>{t(followsSomeone ? 'home.noFeedTrips' : 'home.notFollowing')}</Text>
              <Text style={styles.feedEmptyText}>{t('home.noFeedText')}</Text>
              <AppButton label={t('home.seePeople')} onPress={() => navigation.navigate('Community')} />
            </View>
          ) : (
            <View style={styles.grid}>
              {feed.map(item => (
                <View key={item.id} style={styles.gridItem}>
                  <ItineraryCard
                    itinerary={item}
                    onPress={() => navigation.navigate('Itinerary', { id: item.id })}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* World Map: for visitors */}
      {!isAuthenticated && destinations.length > 0 && (
        <WorldMapSection destinations={destinations} onSelectDestination={(name) => navigation.navigate('Explore', { destination: name, requestedAt: Date.now() })} />
      )}

      {/* Featured Itineraries + People: only in discover tab */}
      {(!isAuthenticated || tab === HOME_TABS.DISCOVER) && (
      <>
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle} accessibilityRole="header">{t('home.vanTrips')}</Text>
            {!isAuthenticated && <Text style={styles.sectionSubtitle}>{t('home.featuredSubtitle')}</Text>}
          </View>
          <AppButton kind="link" label={t('home.seeAll')} onPress={() => navigation.navigate('Explore')} />
        </View>

        <View style={styles.grid}>
          {itinerariesLoading
            ? Array.from({ length: 4 }, (_, i) => (
                <View key={`sk-${i}`} style={styles.gridItem}><ItineraryCardSkeleton /></View>
              ))
            : (itineraries ?? []).length === 0
              ? <Text style={styles.empty}>{t('home.noTripsYet')}</Text>
              : (itineraries ?? []).map(item => (
                  <View key={item.id} style={styles.gridItem}>
                    <ItineraryCard
                      itinerary={item}
                      onPress={() => navigation.navigate('Itinerary', { id: item.id })}
                    />
                  </View>
                ))
          }
        </View>
      </View>

      {/* People you may like */}
      {(usersLoading || users?.length > 0) && (
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle} accessibilityRole="header">{t('home.peopleYouMayLike')}</Text>
            {!isAuthenticated && <Text style={styles.sectionSubtitle}>{t('home.peopleSubtitle')}</Text>}
          </View>
          <AppButton kind="link" label={t('home.seeAllPeople')} onPress={() => navigation.navigate('Community')} />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.usersList}
        >
          {usersLoading
            ? Array.from({ length: 5 }, (_, i) => <UserAvatarSkeleton key={`sk-${i}`} />)
            : (users ?? []).map(user => (
                <TouchableOpacity
                  key={user.id}
                  style={styles.userCard}
                  onPress={() => navigation.navigate('UserProfile', { id: user.id })}
                  activeOpacity={0.8}
                >
                  {user.avatarUrl ? (
                    <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarFallback]}>
                      <Text style={styles.avatarInitial}>{user.username?.charAt(0).toUpperCase() || '?'}</Text>
                    </View>
                  )}
                  <Text style={styles.username} numberOfLines={1}>@{user.username}</Text>
                  {user.totalItineraries > 0 && (
                    <Text style={styles.userTrips}>{t('community.trips', { count: user.totalItineraries })}</Text>
                  )}
                </TouchableOpacity>
              ))
          }
        </ScrollView>
      </View>
      )}

      </>
      )}

      {/* CTA for guests */}
      {!isAuthenticated && (
        <View style={styles.cta}>
          <Text style={styles.ctaTitle}>{t('home.joinCommunity')}</Text>
          <Text style={styles.ctaSubtitle}>
            {t('home.joinCommunityDesc')}
          </Text>
          <TouchableOpacity
            style={styles.ctaBtn}
            onPress={() => navigation.navigate('Register')}
            activeOpacity={0.85}
          >
            <Text style={styles.ctaBtnText}>{t('nav.createAccountBtn')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },
  content: { gap: 24, paddingBottom: 32 },

  greeting: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: PAGE_GUTTER, paddingRight: PAGE_GUTTER - 10, marginBottom: -8 },
  greetingTitle: { flex: 1, paddingTop: 6, fontSize: TEXT.page, lineHeight: 32, fontWeight: '700', color: THEME.text },
  greetingActions: { flexDirection: 'row' },
  bell: { width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
  bellDot: {
    position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 5,
    borderWidth: 2, borderColor: THEME.page, backgroundColor: COLORS.primary,
  },

  pitch: { gap: 12, paddingHorizontal: PAGE_GUTTER },
  pitchText: { marginBottom: 4, fontSize: TEXT.body, lineHeight: 23, color: THEME.paragraph },

  tabs: {
    flexDirection: 'row', marginHorizontal: PAGE_GUTTER, marginBottom: -8, padding: 4,
    borderRadius: RADIUS.control, backgroundColor: THEME.surfaceMuted,
  },
  tab: { flex: 1, minHeight: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  tabActive: { backgroundColor: THEME.surface },
  tabText: { fontSize: TEXT.small, color: THEME.paragraph },
  tabTextActive: { fontWeight: '600', color: THEME.text },

  feedEmpty: { alignItems: 'center', gap: 10, padding: 24, borderRadius: RADIUS.card, backgroundColor: THEME.surface },
  feedEmptyTitle: { fontSize: TEXT.card, fontWeight: '600', color: THEME.text, textAlign: 'center' },
  feedEmptyText: { marginBottom: 6, fontSize: TEXT.small, lineHeight: 20, color: THEME.secondary, textAlign: 'center' },

  section: { paddingHorizontal: PAGE_GUTTER },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 },
  sectionHeading: { flex: 1 },
  sectionTitle: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text },
  sectionSubtitle: { marginTop: 2, fontSize: TEXT.small, color: THEME.secondary },
  empty: { fontSize: TEXT.small, color: THEME.secondary },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  gridItem: { width: '48.2%' },

  usersList: { gap: 12 },
  userCard: { width: 88, alignItems: 'center' },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.accent },
  avatarInitial: { fontSize: 22, fontWeight: '700', color: '#fff' },
  username: { width: 88, marginTop: 6, fontSize: TEXT.label, color: THEME.paragraph, textAlign: 'center' },
  userTrips: { marginTop: 1, fontSize: TEXT.label, color: THEME.secondary },

  cta: { alignItems: 'center', marginHorizontal: PAGE_GUTTER, padding: 24, borderRadius: RADIUS.card, backgroundColor: COLORS.accent },
  ctaTitle: { fontSize: TEXT.section, fontWeight: '700', color: '#fff', textAlign: 'center' },
  ctaSubtitle: { marginTop: 8, marginBottom: 16, fontSize: TEXT.small, lineHeight: 20, color: 'rgba(255,255,255,0.9)', textAlign: 'center' },
  ctaBtn: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 18, borderRadius: RADIUS.control, backgroundColor: THEME.surface },
  ctaBtnText: { fontSize: TEXT.body, fontWeight: '600', color: THEME.text },
});

export default HomeScreen;
