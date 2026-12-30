import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Image, RefreshControl, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { showAlert } from '../../utils/alert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  followUser, initAllUsers, loadMoreUsers, unfollowUser,
  selectAllUsers, selectAllUsersCurrentPage, selectAllUsersError, selectAllUsersLoading,
  selectAllUsersLoadingMore, selectAllUsersTotalPages,
  selectIsAuthenticated, selectMe, selectAuthUser, setUserInfo, ANALYTICS_EVENTS,
} from '@tobeatraveller/shared';
import { cardInnerActions } from '../../utils/accessibility';
import { trackEvent } from '../../utils/analytics';
import { UserCardSkeleton } from '../../components/Skeleton';
import TripPhoto from '../../components/TripPhoto';
import { buildSkeletonItems, FILLER_ITEM_ID, padForTwoColumns } from '../../utils/gridListHelpers';
import { SIGN_IN_REASONS, useSignInPrompt } from '../../components/SignInPrompt';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

const CommunityScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;

  const allUsers     = useSelector(selectAllUsers);
  const users        = allUsers?.filter(user => String(user.id) !== String(authUser?.id));
  const loading      = useSelector(selectAllUsersLoading);
  const loadError    = useSelector(selectAllUsersError);
  const loadingMore  = useSelector(selectAllUsersLoadingMore);
  const currentPage  = useSelector(selectAllUsersCurrentPage);
  const totalPages   = useSelector(selectAllUsersTotalPages);

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('itineraries');
  const searchTimer = useRef(null);
  const hasMore = currentPage < totalPages;

  // Initial load and debounced search
  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      dispatch(initAllUsers({ searchName: search, sortBy, page: 1 }));
    }, search ? 400 : 0);
    return () => clearTimeout(searchTimer.current);
  }, [search, sortBy]);

  const handleLoadMore = () => {
    if (hasMore && !loadingMore) {
      dispatch(loadMoreUsers(currentPage + 1, search, sortBy));
    }
  };

  const handleRefresh = () => {
    dispatch(initAllUsers({ searchName: search, sortBy, page: 1 }));
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>{t('community.title')}</Text>
          <Text style={styles.memberCount}>{t('community.growingCommunity')}</Text>
        </View>
        <Text style={styles.subtitle}>{t('community.subtitle')}</Text>

        {/* Search */}
        <View style={styles.searchRow}>
          <View style={styles.searchInput}>
            <Ionicons name="search" size={18} color={THEME.secondary} />
            <TextInput
              style={styles.searchField}
              value={search}
              onChangeText={setSearch}
              placeholder={t('community.searchPlaceholder')}
              placeholderTextColor={THEME.secondary}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} style={styles.clearBtn}>
                <Ionicons name="close" size={18} color={THEME.secondary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Sort toggle */}
          <View style={styles.sortRow}>
            {[
              { value: 'itineraries', label: t('community.sortMostTrips') },
              { value: 'username', label: t('community.sortAZ') },
            ].map(opt => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.sortChip, sortBy === opt.value && styles.sortChipSelected]}
                onPress={() => setSortBy(opt.value)}
              >
                <Text style={[styles.sortChipText, sortBy === opt.value && styles.sortChipTextSelected]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Guest CTA overlay */}
      {!isAuthenticated && !loading && users?.length > 0 && (
        <View style={styles.guestCta}>
          <Text style={styles.guestCtaTitle}>{t('community.joinCommunity')}</Text>
          <View style={styles.guestCtaBtns}>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.navigate('Register')}>
              <Text style={styles.primaryBtnText}>{t('community.createAccount')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => navigation.navigate('Login')}>
              <Text style={styles.secondaryBtnText}>{t('community.logIn')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <FlatList
        data={loading && !(users ?? []).length
          ? buildSkeletonItems()
          : padForTwoColumns(users ?? [])}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading && !loadingMore} onRefresh={handleRefresh} tintColor={COLORS.primary} />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          // Without it a list that could not be loaded said nobody was here, which was not true.
          !loading && loadError ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyHint}>{t('community.errorMsg')}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={handleRefresh} accessibilityRole="button">
                <Text style={styles.retryButtonText}>{t('common.retry')}</Text>
              </TouchableOpacity>
            </View>
          ) : !loading ? (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={36} color={THEME.secondary} />
              {/* The search box already shows what was searched and clears it:
                  what's left to offer is inviting whoever isn't here yet. */}
              {search.length > 0 ? (
                <>
                  <Text style={styles.emptyTitle}>{t('community.noTravelersFor', { query: search })}</Text>
                  <Text style={styles.emptyHint}>{t('community.noTravelersHint')}</Text>
                  {isAuthenticated && (
                    <TouchableOpacity style={styles.inviteButton} onPress={() => navigation.navigate('Referral')} accessibilityRole="button">
                      <Text style={styles.inviteButtonText}>{t('community.inviteButton')}</Text>
                    </TouchableOpacity>
                  )}
                </>
              ) : (
                <Text style={styles.emptyText}>{t('community.noTravellersFound')}</Text>
              )}
            </View>
          ) : null
        }
        ListFooterComponent={
          loadingMore
            ? <ActivityIndicator color={COLORS.accent} style={{ marginVertical: 16 }} />
            // The end of the list, however short: a way to bring more people in.
            : isAuthenticated && !hasMore && !loading && (users ?? []).length > 0
              ? search
                // Searching, the person may not be among those found.
                ? (
                  <TouchableOpacity style={styles.searchInvite} onPress={() => navigation.navigate('Referral')} accessibilityRole="button">
                    <Text style={styles.emptyHint}>{t('community.searchInvite')}</Text>
                    <Text style={styles.searchInviteLink}>{t('community.inviteButton')}</Text>
                  </TouchableOpacity>
                )
                : <InviteCard onPress={() => navigation.navigate('Referral')} t={t} />
              : null
        }
        renderItem={({ item }) => (
          <View style={styles.cardWrapper}>
            {item._skeleton ? <UserCardSkeleton />
              : item.id === FILLER_ITEM_ID ? null
              : <UserCard
                  user={item} me={me} isAuthenticated={isAuthenticated}
                  onPress={() => navigation.navigate('UserProfile', { id: item.id })}
                />
            }
          </View>
        )}
      />

      {/* Skeleton handles initial load via FlatList data */}
    </View>
  );
};

const InviteCard = ({ onPress, t }) => (
  <View style={styles.invite}>
    <Text style={styles.inviteTitle}>{t('community.inviteTitle')}</Text>
    <Text style={styles.inviteText}>{t('community.inviteText')}</Text>
    <TouchableOpacity style={styles.inviteButton} onPress={onPress} accessibilityRole="button">
      <Text style={styles.inviteButtonText}>{t('community.inviteButton')}</Text>
    </TouchableOpacity>
  </View>
);

const UserCard = ({ user, me, isAuthenticated, onPress }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const promptSignIn = useSignInPrompt();
  const [following, setFollowing] = useState(
    !!me?.followingListIds?.some(f => String(f.id) === String(user.id))
  );
  const [loadingFollow, setLoadingFollow] = useState(false);

  const handleFollow = async () => {
    if (!isAuthenticated) { promptSignIn(SIGN_IN_REASONS.FOLLOW); return; }
    setLoadingFollow(true);
    try {
      if (following) await unfollowUser(user.id);
      else {
        await followUser(user.id);
        trackEvent(ANALYTICS_EVENTS.USER_FOLLOWED);
      }
      setFollowing(f => !f);
      // Keep me.followingListIds fresh so state is correct on next render
      if (me?.id) dispatch(setUserInfo(me.id));
    } catch {
      showAlert(t('errors.somethingWrong'), t('followers.couldNotUpdate'));
    }
    finally { setLoadingFollow(false); }
  };

  const tagline = user.bio
    || (user.lastItinerary?.title ? `${t('community.lastTripPrefix')} ${user.lastItinerary.title}` : t('community.noTripsYet'));

  // A person, not a trip (as on the web): face and name lead, the last trip
  // is a thin banner, and following them is a full-width button.
  return (
    <TouchableOpacity
      style={styles.userCard}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`@${user.username}`}
      {...cardInnerActions([{
        name: 'follow', label: following ? t('followers.unfollow') : t('community.follow'), onPress: handleFollow,
      }])}
    >
      <View style={styles.userCardBanner}>
        <TripPhoto uri={user.lastItinerary?.photoUrl} style={styles.userCardBannerImg} />
      </View>
      <View style={styles.userCardAvatarWrapper}>
        {user.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={styles.userCardAvatar} />
        ) : (
          <View style={styles.userCardAvatarFallback}>
            <Text style={styles.userCardAvatarInitial}>
              {user.username?.charAt(0).toUpperCase() || '?'}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.userCardBody}>
        <View style={styles.userCardNameRow}>
          <Text style={styles.userCardUsername} numberOfLines={1}>@{user.username}</Text>
          {user.role === 'official' && (
            <View style={styles.officialBadge}><Ionicons name="checkmark" size={11} color="#fff" /></View>
          )}
        </View>

        {!!user.location && (
          <Text style={styles.userCardLocation} numberOfLines={1}>{user.location}</Text>
        )}
        <Text style={styles.userCardTagline} numberOfLines={2}>{tagline}</Text>
        <Text style={styles.userCardTrips}>{t('community.trips', { count: user.totalItineraries ?? 0 })}</Text>

        <TouchableOpacity
          style={[styles.followBtn, following && styles.followBtnFollowing, loadingFollow && styles.followBtnDisabled]}
          onPress={handleFollow}
          disabled={loadingFollow}
          accessibilityRole="button"
          accessibilityState={{ selected: following, disabled: loadingFollow }}
        >
          <Text style={[styles.followBtnText, following && styles.followBtnTextFollowing]}>
            {loadingFollow ? '…' : following ? t('community.following') : t('community.follow')}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  header: {
    backgroundColor: THEME.page,
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12,
    gap: 10,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  headerTitle: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  subtitle: { fontSize: TEXT.small, color: THEME.secondary, marginTop: -4 },
  memberCount: {
    fontSize: TEXT.label, fontWeight: '600', color: COLORS.accent,
    backgroundColor: THEME.accentLight, borderRadius: RADIUS.pill,
    paddingVertical: 2, paddingHorizontal: 8,
  },

  searchRow: { gap: 8 },
  searchInput: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH_SIZE,
    backgroundColor: THEME.surface, borderRadius: RADIUS.control, paddingHorizontal: 12,
    borderWidth: 1.5, borderColor: THEME.control,
  },
  searchField: { flex: 1, paddingVertical: 10, fontSize: TEXT.small, color: THEME.text },
  clearBtn: { padding: 4 },

  sortRow: { flexDirection: 'row', gap: 8 },
  sortChip: CHIP,
  sortChipSelected: CHIP_ON,
  sortChipText: CHIP_TEXT,
  sortChipTextSelected: CHIP_TEXT_ON,

  list: { paddingHorizontal: 16, paddingTop: 8 },
  row: { gap: 12, marginBottom: 12 },
  cardWrapper: { flex: 1 },


  emptyState: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  emptyText: { fontSize: TEXT.body, color: THEME.secondary, marginBottom: 8 },
  emptyTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text, textAlign: 'center', marginBottom: 6 },
  emptyHint: { fontSize: TEXT.small, lineHeight: 19, color: THEME.secondary, textAlign: 'center', marginBottom: 14 },
  searchInvite: { alignItems: 'center', marginTop: 12 },
  searchInviteLink: { fontSize: TEXT.small, fontWeight: '700', color: COLORS.accent, marginTop: -8 },
  invite: {
    alignItems: 'center', gap: 8, marginTop: 8, padding: 20,
    borderRadius: RADIUS.card,
    backgroundColor: THEME.accentLight,
  },
  inviteTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text, textAlign: 'center' },
  inviteText: { fontSize: TEXT.small, lineHeight: 19, color: THEME.secondary, textAlign: 'center' },
  inviteButton: { marginTop: 4, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 20, borderRadius: RADIUS.control, backgroundColor: COLORS.primary },
  inviteButtonText: { fontSize: TEXT.small, fontWeight: '700', color: '#fff' },
  retryButton: { marginTop: 4, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 20, borderRadius: RADIUS.control, backgroundColor: COLORS.primary },
  retryButtonText: { fontSize: TEXT.small, fontWeight: '600', color: '#fff' },

  // Guest CTA
  guestCta: {
    marginHorizontal: 16, marginBottom: 8, padding: 12,
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, alignItems: 'center',
  },
  guestCtaTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text, marginBottom: 10 },
  guestCtaBtns: { flexDirection: 'row', gap: 10 },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 20 },
  primaryBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
  secondaryBtn: { borderWidth: 1.5, borderColor: THEME.control, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 20 },
  secondaryBtnText: { color: THEME.paragraph, fontWeight: '600', fontSize: TEXT.small },

  // User card
  userCard: {
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, overflow: 'hidden',
  },
  userCardBanner: { height: 56 },
  userCardBannerImg: { width: '100%', height: '100%' },
  userCardAvatarWrapper: {
    alignSelf: 'center', marginTop: -28,
    borderWidth: 3, borderColor: THEME.surface, borderRadius: 31,
  },
  userCardAvatar: { width: 56, height: 56, borderRadius: 28 },
  userCardAvatarFallback: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center',
  },
  userCardAvatarInitial: { color: '#fff', fontWeight: '700', fontSize: TEXT.section },
  userCardBody: { flex: 1, alignItems: 'center', paddingTop: 6, paddingHorizontal: 10, paddingBottom: 10, gap: 3 },
  userCardNameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%' },
  userCardUsername: { fontSize: TEXT.small, fontWeight: '700', color: THEME.text, flexShrink: 1 },
  officialBadge: {
    width: 16, height: 16, borderRadius: 8,
    backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center',
  },
  userCardLocation: { fontSize: TEXT.label, color: THEME.secondary, maxWidth: '100%' },
  userCardTagline: { fontSize: TEXT.label, lineHeight: 16, color: THEME.paragraph, textAlign: 'center' },
  userCardTrips: { marginTop: 'auto', fontSize: TEXT.label, fontWeight: '600', color: THEME.secondary },
  followBtn: {
    alignSelf: 'stretch', marginTop: 6, minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
    borderRadius: RADIUS.control, borderWidth: 1.5, borderColor: COLORS.accent,
  },
  followBtnFollowing: { borderColor: THEME.control },
  followBtnDisabled: { opacity: 0.5 },
  followBtnText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
  followBtnTextFollowing: { color: THEME.paragraph },
});

export default CommunityScreen;
