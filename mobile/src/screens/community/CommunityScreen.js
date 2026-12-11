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
import { COLORS, shadow } from '../../utils/styles';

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
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={styles.searchField}
              value={search}
              onChangeText={setSearch}
              placeholder={t('community.searchPlaceholder')}
              placeholderTextColor="#6b7280"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} style={styles.clearBtn}>
                <Text style={styles.clearBtnText}>✕</Text>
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
          <RefreshControl refreshing={loading && !loadingMore} onRefresh={handleRefresh} tintColor="#B5501B" />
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
              <Text style={styles.emptyEmoji}>👥</Text>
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
            ? <ActivityIndicator color="#B5501B" style={{ marginVertical: 16 }} />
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
            <View style={styles.officialBadge}><Text style={styles.officialText}>✓</Text></View>
          )}
        </View>

        {!!user.location && (
          <Text style={styles.userCardLocation} numberOfLines={1}>📍 {user.location}</Text>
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
  container: { flex: 1, backgroundColor: '#f8fafc' },

  header: {
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12,
    gap: 10,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  backBtn: { padding: 4, marginRight: 4 },
  backText: { fontSize: 20, color: '#374151' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: -4 },
  memberCount: {
    fontSize: 12, fontWeight: '600', color: '#B5501B',
    backgroundColor: '#FFF0E8', borderRadius: 999,
    paddingVertical: 2, paddingHorizontal: 8,
  },

  searchRow: { gap: 8 },
  searchInput: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12,
    borderWidth: 1, borderColor: '#e5e7eb',
    ...shadow(1, 0.04, 4, 1),
  },
  searchIcon: { fontSize: 14 },
  searchField: { flex: 1, paddingVertical: 10, fontSize: 14, color: '#111827' },
  clearBtn: { padding: 4 },
  clearBtnText: { color: '#6b7280', fontSize: 13 },

  sortRow: { flexDirection: 'row', gap: 8 },
  sortChip: {
    paddingVertical: 5, paddingHorizontal: 14, borderRadius: 999,
    borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff',
  },
  sortChipSelected: { backgroundColor: '#B5501B', borderColor: '#B5501B' },
  sortChipText: { fontSize: 13, color: '#6b7280', fontWeight: '500' },
  sortChipTextSelected: { color: '#fff', fontWeight: '600' },

  list: { paddingHorizontal: 12, paddingTop: 8 },
  row: { gap: 12, marginBottom: 12 },
  cardWrapper: { flex: 1 },
  cardWrapperHalf: { flex: 0, width: '47.5%' },

  fullLoader: { position: 'absolute', top: 160, alignSelf: 'center' },

  emptyState: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  emptyEmoji: { fontSize: 40, marginBottom: 12 },
  emptyText: { fontSize: 15, color: '#6b7280', marginBottom: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#1f2937', textAlign: 'center', marginBottom: 6 },
  emptyHint: { fontSize: 13, lineHeight: 19, color: '#6b7280', textAlign: 'center', marginBottom: 14 },
  searchInvite: { alignItems: 'center', marginTop: 12 },
  searchInviteLink: { fontSize: 14, fontWeight: '700', color: '#B5501B', marginTop: -8 },
  invite: {
    alignItems: 'center', gap: 8, marginTop: 8, padding: 20,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B5501B', borderRadius: 16,
    backgroundColor: '#fff7f2',
  },
  inviteTitle: { fontSize: 16, fontWeight: '700', color: '#1f2937', textAlign: 'center' },
  inviteText: { fontSize: 13, lineHeight: 19, color: '#6b7280', textAlign: 'center' },
  inviteButton: { marginTop: 4, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 999, backgroundColor: '#B5501B' },
  inviteButtonText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  retryButton: { marginTop: 4, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 999, backgroundColor: '#B5501B' },
  retryButtonText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  // Guest CTA
  guestCta: {
    marginHorizontal: 16, marginBottom: 8, padding: 12,
    backgroundColor: '#fff', borderRadius: 14, alignItems: 'center',
    ...shadow(2, 0.06, 8, 2),
  },
  guestCtaTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 10 },
  guestCtaBtns: { flexDirection: 'row', gap: 10 },
  primaryBtn: { backgroundColor: '#B5501B', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 20 },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  secondaryBtn: { borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 20 },
  secondaryBtnText: { color: '#374151', fontWeight: '600', fontSize: 14 },

  // User card
  userCard: {
    backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden',
    ...shadow(2, 0.06, 8, 2),
  },
  userCardBanner: { height: 56 },
  userCardBannerImg: { width: '100%', height: '100%' },
  userCardAvatarWrapper: {
    alignSelf: 'center', marginTop: -28,
    borderWidth: 3, borderColor: '#fff', borderRadius: 31,
  },
  userCardAvatar: { width: 56, height: 56, borderRadius: 28 },
  userCardAvatarFallback: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: '#B5501B', alignItems: 'center', justifyContent: 'center',
  },
  userCardAvatarInitial: { color: '#fff', fontWeight: '700', fontSize: 20 },
  userCardBody: { flex: 1, alignItems: 'center', paddingTop: 6, paddingHorizontal: 10, paddingBottom: 10, gap: 3 },
  userCardNameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%' },
  userCardUsername: { fontSize: 13, fontWeight: '700', color: '#111827', flexShrink: 1 },
  officialBadge: {
    width: 16, height: 16, borderRadius: 8,
    backgroundColor: '#B5501B', alignItems: 'center', justifyContent: 'center',
  },
  officialText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  userCardLocation: { fontSize: 11, color: '#6b7280', maxWidth: '100%' },
  userCardTagline: { fontSize: 12, lineHeight: 16, color: '#374151', textAlign: 'center' },
  userCardTrips: { marginTop: 'auto', fontSize: 11, fontWeight: '600', color: '#6b7280' },
  followBtn: {
    alignSelf: 'stretch', marginTop: 6, paddingVertical: 8, alignItems: 'center',
    borderRadius: 999, backgroundColor: COLORS.primary,
  },
  followBtnFollowing: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#e5e7eb' },
  followBtnDisabled: { opacity: 0.5 },
  followBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },
  followBtnTextFollowing: { color: '#374151' },
});

export default CommunityScreen;
