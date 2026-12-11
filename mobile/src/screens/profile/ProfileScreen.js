import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  Alert, Image, ScrollView,
  Share, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import {
  BADGE_EMOJI, countryFlag, filterItineraries, summarizePassport,
  blockUser, followUser, getBlockStatus, getItinerariesByUserId, getUserById, getUserFavorites, unblockUser,
  selectAuthUser, selectIsAuthenticated, selectMe, selectMyItineraries,
  PASSPORT_SHARE_SOURCES, RECAP_SOURCES, setUserInfo, unfollowUser, selectMyItinerariesLoaded,
  getMyReferralInfo, profileShareUrl, ANALYTICS_EVENTS,
} from '@tobeatraveller/shared';
import { cardInnerActions } from '../../utils/accessibility';
import { trackEvent } from '../../utils/analytics';
import ItineraryCard from '../../components/ItineraryCard';
import { ItineraryCardSkeleton, ProfileSkeleton } from '../../components/Skeleton';
import { shadow } from '../../utils/styles';
import { WEB_URL } from '../../utils/config';
import { useUserPassport } from '../../hooks/useUserPassport';
import PassportShareModal from '../../components/PassportShareModal';
import ReportModal from '../../components/ReportModal';
import AccountMenuButton from '../../components/AccountMenuButton';
import { showAlert } from '../../utils/alert';
import { SIGN_IN_REASONS, useSignInPrompt } from '../../components/SignInPrompt';
import RecapBanner from '../../components/RecapBanner';

const MAX_PASSPORT_CARD_FLAGS = 5;
const COMPLETENESS_FIELDS = [
  { key: 'name',      tipKey: 'profile.completenessTipName' },
  { key: 'bio',       tipKey: 'profile.completenessTipBio' },
  { key: 'about',     tipKey: 'profile.completenessTipAbout' },
  { key: 'location',  tipKey: 'profile.completenessTipLocation' },
  { key: 'avatarUrl', tipKey: 'profile.completenessTipPhoto' },
];

const PROFILE_TAB_ROUTE = 'Profile';
const HTTP_NOT_FOUND = 404;
const LOAD_ERRORS = { NOT_FOUND: 'notFound', FAILED: 'failed' };

const ProfileScreen = ({ route, navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const promptSignIn = useSignInPrompt();
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;
  const myItineraries = useSelector(selectMyItineraries);
  const myItinerariesLoaded = useSelector(selectMyItinerariesLoaded);

  const profileId = route.params?.id;
  const isOwnProfile = !profileId || (me && String(profileId) === String(me.id));

  // Tracks the profile currently on screen, so a follow toggle that resolves after
  // navigating to a different profile (React Navigation reuses this screen instance)
  // doesn't write its result into the wrong profile's state.
  const profileIdRef = useRef(profileId);
  useEffect(() => {
    profileIdRef.current = profileId;
    setFollowLoading(false);
  }, [profileId]);

  const [otherUser, setOtherUser] = useState(null);
  const [otherItineraries, setOtherItineraries] = useState([]);
  const [loading, setLoading] = useState(!!profileId && !isOwnProfile);
  const [loadError, setLoadError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [savedTrips, setSavedTrips] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [visibility, setVisibility] = useState('all');

  const user = isOwnProfile ? me : otherUser;
  const passportUserId = isOwnProfile ? me?.id : profileId;
  const { passport } = useUserPassport(passportUserId);
  const [isPassportShareOpen, setIsPassportShareOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockLoading, setBlockLoading] = useState(false);
  const passportSummary = summarizePassport(passport, MAX_PASSPORT_CARD_FLAGS);
  // Other viewers only see the card once there is something public in it.
  const showPassportCard = passportSummary
    && (isOwnProfile || passportSummary.earnedCount > 0 || passportSummary.countryCount > 0);
  const rawItineraries = isOwnProfile ? (myItineraries ?? []) : otherItineraries;
  const itineraries = isOwnProfile
    ? filterItineraries(rawItineraries, { visibility: visibility === 'all' ? '' : visibility })
    : rawItineraries;
  // As a tab it's a starting point: going back would only jump to another tab.
  const canGoBack = route.name !== PROFILE_TAB_ROUTE && navigation.canGoBack();

  useEffect(() => { setAvatarError(false); }, [user?.avatarUrl]);

  useEffect(() => {
    if (!isOwnProfile || !isAuthenticated) return;
    setSavedLoading(true);
    getUserFavorites()
      .then(data => setSavedTrips(Array.isArray(data) ? data : []))
      .catch(() => setSavedTrips([]))
      .finally(() => setSavedLoading(false));
  }, [isOwnProfile, isAuthenticated]);

  useEffect(() => {
    if (isOwnProfile || !profileId) return;
    (async () => {
      try {
        const [u, its] = await Promise.all([
          getUserById(profileId),
          getItinerariesByUserId(profileId),
        ]);
        setOtherUser(u);
        setOtherItineraries(its ?? []);
        const following = me?.followingListIds?.some(f => String(f.id) === String(profileId));
        setIsFollowing(!!following);
        setLoadError(null);
      } catch (error) {
        setLoadError(error?.status === HTTP_NOT_FOUND ? LOAD_ERRORS.NOT_FOUND : LOAD_ERRORS.FAILED);
      }
      finally { setLoading(false); }
    })();
  }, [profileId, isOwnProfile, me?.id, loadAttempt]);

  const retryLoad = () => {
    setLoadError(null);
    setLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  };

  // By name (/@tbat), a page anyone can open, and on your own profile with
  // your invite code, so whoever signs up from it counts as invited by you.
  const handleShare = async () => {
    // Still loading: without the name there is no link to share yet.
    if (!user?.username) return;
    try {
      const referralCode = isOwnProfile ? (await getMyReferralInfo().catch(() => null))?.referralCode : null;
      const url = profileShareUrl(WEB_URL, user?.username, referralCode);
      await Share.share({ message: `${t('profile.shareText', { username: user?.username })} ${url}`, url, title: user?.username });
    } catch {
      showAlert(t('errors.somethingWrong'), t('profile.shareProfileError'));
    }
  };

  useEffect(() => {
    setIsBlocked(false);
    if (isOwnProfile || !isAuthenticated || !profileId) return undefined;
    let cancelled = false;
    getBlockStatus(profileId).then(({ blocked }) => { if (!cancelled) setIsBlocked(blocked); }).catch(() => {});
    return () => { cancelled = true; };
  }, [profileId, isOwnProfile, isAuthenticated]);

  // Blocking also ends any follow between the two, so the followed list is read again.
  const changeBlock = async (block) => {
    setBlockLoading(true);
    try {
      if (block) await blockUser(profileId);
      else await unblockUser(profileId);
      setIsBlocked(block);
      if (block) setIsFollowing(false);
      if (me?.id) dispatch(setUserInfo(me.id));
    } catch {
      showAlert(t('errors.somethingWrong'), t('block.error'));
    } finally {
      setBlockLoading(false);
    }
  };

  // Blocking asks first: it ends any follow and hides their comments. Unblocking does not.
  const handleBlockPress = () => {
    if (isBlocked) {
      changeBlock(false);
      return;
    }
    showAlert(t('block.confirmTitle', { username: user?.username }), t('block.confirmDesc'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('block.confirmButton'), style: 'destructive', onPress: () => changeBlock(true) },
    ]);
  };

  // Report and block behind "⋯", each with its name, as on a trip: two bare icons next to
  // "Follow" said nothing and were one slip away from it.
  const openOtherProfileActions = () => {
    Alert.alert(`@${user?.username}`, undefined, [
      { text: t('report.button'), onPress: () => setIsReportOpen(true) },
      ...(isBlocked || blockLoading ? [] : [{ text: t('block.button'), style: 'destructive', onPress: handleBlockPress }]),
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  // The lists of who follows whom are for members, as on the other social apps.
  const openFollows = (type) => {
    if (!isAuthenticated) { promptSignIn(SIGN_IN_REASONS.FOLLOW_LIST); return; }
    navigation.navigate('Follows', { userId: user?.id, type });
  };

  const handleFollowToggle = async () => {
    if (!isAuthenticated) { promptSignIn(SIGN_IN_REASONS.FOLLOW); return; }
    const requestedProfileId = profileId;
    const wasFollowing = isFollowing;
    setIsFollowing(!wasFollowing);
    setFollowLoading(true);
    try {
      if (wasFollowing) {
        await unfollowUser(requestedProfileId);
      } else {
        await followUser(requestedProfileId);
        trackEvent(ANALYTICS_EVENTS.USER_FOLLOWED);
      }
      if (profileIdRef.current !== requestedProfileId) return;
      if (me?.id) dispatch(setUserInfo(me.id));
    } catch {
      if (profileIdRef.current !== requestedProfileId) return;
      setIsFollowing(wasFollowing);
      showAlert(t('errors.somethingWrong'), t('followers.couldNotUpdate'));
    }
    finally { if (profileIdRef.current === requestedProfileId) setFollowLoading(false); }
  };

  if (!isAuthenticated && isOwnProfile) {
    return <UnauthView navigation={navigation} insets={insets} t={t} />;
  }

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ProfileSkeleton />
      </View>
    );
  }

  // Without this, a profile that could not be loaded showed an empty card, "@undefined" and a live
  // "Follow". Asking again cannot bring back one that does not exist or is not available to this viewer.
  if (!isOwnProfile && loadError) {
    const notFound = loadError === LOAD_ERRORS.NOT_FOUND;
    return (
      <View style={[styles.errorScreen, { paddingTop: insets.top }]}>
        {canGoBack && (
          <TouchableOpacity
            style={[styles.errorBackBtn, { top: insets.top + 12 }]}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <Text style={styles.errorBackBtnText}>←</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.errorText}>{t(notFound ? 'errors.profileUnavailable' : 'errors.profileLoad')}</Text>
        {!notFound && (
          <TouchableOpacity style={styles.errorRetryBtn} onPress={retryLoad} accessibilityRole="button">
            <Text style={styles.errorRetryBtnText}>{t('common.retry')}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  const followsYou = !isOwnProfile && isAuthenticated && me &&
    user?.followingListIds?.some(f => String(f.id) === String(me.id));

  const completenessCount = COMPLETENESS_FIELDS.filter(f => !!user?.[f.key]).length;
  const completenessPct = Math.round((completenessCount / COMPLETENESS_FIELDS.length) * 100);
  const nextMissingField = COMPLETENESS_FIELDS.find(f => !user?.[f.key]);
  // Your own: every trip of your trips section below, private ones too,
  // whatever its visibility filter shows; a dash until they've loaded.
  const tripsCount = isOwnProfile ? (myItinerariesLoaded ? rawItineraries.length : null) : (user?.totalItineraries ?? 0);

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      {/* Banner */}
      <LinearGradient
        colors={['#B5501B', '#93400F']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.banner, canGoBack && { paddingTop: insets.top + 8 }]}
      >
        {canGoBack && (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityLabel={t('common.back')}
          >
            <Text style={styles.backBtnText}>←</Text>
          </TouchableOpacity>
        )}
      </LinearGradient>

      {/* Card: avatar + actions + info */}
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.avatarWrapper}>
            {user?.avatarUrl && !avatarError ? (
              <Image
                source={{ uri: user.avatarUrl }}
                style={styles.avatar}
                resizeMode="cover"
                onError={() => setAvatarError(true)}
              />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>
                  {user?.username?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || '?'}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={handleShare}
              accessibilityRole="button"
              accessibilityLabel={t('profile.shareProfile')}
            >
              <Ionicons name="share-outline" size={18} color="#374151" />
            </TouchableOpacity>
            {isOwnProfile ? (
              <>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => navigation.navigate('EditProfile')}
                >
                  <Text style={styles.secondaryBtnText}>✏️  {t('profile.editProfile')}</Text>
                </TouchableOpacity>
                <AccountMenuButton navigation={navigation} style={styles.iconBtn} />
              </>
            ) : (
              <>
                {isBlocked ? (
                  <TouchableOpacity
                    style={[styles.primaryBtn, styles.secondaryBtn, blockLoading && styles.btnDisabled]}
                    onPress={handleBlockPress}
                    disabled={blockLoading}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.primaryBtnText, styles.secondaryBtnText]}>{t('block.unblockButton')}</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.primaryBtn, isFollowing && styles.secondaryBtn, followLoading && styles.btnDisabled]}
                    onPress={handleFollowToggle}
                    disabled={followLoading}
                  >
                    <Text style={[styles.primaryBtnText, isFollowing && styles.secondaryBtnText]}>
                      {followLoading ? '…' : isFollowing ? t('profile.unfollow') : t('profile.follow')}
                    </Text>
                  </TouchableOpacity>
                )}
                {isAuthenticated && (
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={openOtherProfileActions}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.moreOptions')}
                  >
                    <Ionicons name="ellipsis-horizontal" size={16} color="#374151" />
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>

        <View style={styles.userInfo}>
          {!!user?.name && <Text style={styles.displayName}>{user.name}</Text>}

          <View style={styles.usernameRow}>
            <Text style={styles.username}>@{user?.username}</Text>
            {user?.role === 'official' && (
              <View style={styles.officialBadge}><Text style={styles.officialText}>✓</Text></View>
            )}
            {followsYou && (
              <View style={styles.followsYouBadge}>
                <Text style={styles.followsYouText}>{t('profile.followsYou')}</Text>
              </View>
            )}
          </View>

          {/* Counters right under the name: who this is, then their activity,
              before the bio and the smaller details. */}
          <View style={styles.stats}>
            <TouchableOpacity
              style={styles.stat}
              onPress={() => isOwnProfile && navigation.navigate('MyItineraries')}
            >
              <Text style={styles.statNumber}>{tripsCount ?? '–'}</Text>
              <Text style={styles.statLabel}>{t('profile.tripsStat', { count: tripsCount ?? 0 })}</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity
              style={styles.stat}
              onPress={() => openFollows('followers')}
            >
              <Text style={styles.statNumber}>{user?.followers ?? 0}</Text>
              <Text style={styles.statLabel}>{t('profile.followersStat', { count: user?.followers ?? 0 })}</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity
              style={styles.stat}
              onPress={() => openFollows('following')}
            >
              <Text style={styles.statNumber}>{user?.following ?? 0}</Text>
              <Text style={styles.statLabel}>{t('profile.following')}</Text>
            </TouchableOpacity>
          </View>

          {/* Only the next missing thing is suggested, in the completeness card below, not a wall of chips. */}
          {!!user?.bio && <Text style={styles.bio}>{user.bio}</Text>}

          {!!user?.location && (
            <View style={styles.meta}>
              <Text style={styles.metaItem}>📍 {user.location}</Text>
            </View>
          )}

          {isReportOpen && user?.id && <ReportModal targetType="user" targetId={user.id} onClose={() => setIsReportOpen(false)} />}
          {isOwnProfile && <RecapBanner onPress={() => navigation.navigate('Recap', { from: RECAP_SOURCES.PROFILE })} />}
          {isOwnProfile && (
            <PassportShareModal
              userId={passportUserId}
              visible={isPassportShareOpen}
              onClose={() => setIsPassportShareOpen(false)}
              source={PASSPORT_SHARE_SOURCES.PROFILE}
            />
          )}
        </View>

        {/* Completeness bar (own profile, < 100%) */}
        {isOwnProfile && completenessPct < 100 && (
          <View style={styles.completeness}>
            <View style={styles.completenessHeader}>
              <Text style={styles.completenessLabel}>{t('profile.profileStrength')}</Text>
              <Text style={styles.completenessPct}>{completenessPct}%</Text>
            </View>
            <View style={styles.completenessTrack}>
              <View style={[styles.completenessFill, { width: `${completenessPct}%` }]} />
            </View>
            <TouchableOpacity style={styles.completenessNext} onPress={() => navigation.navigate('EditProfile')} accessibilityRole="button">
              <Text style={styles.completenessTip}>+ {t(nextMissingField.tipKey)}</Text>
              <Ionicons name="chevron-forward" size={14} color="#B5501B" />
            </TouchableOpacity>
          </View>
        )}
      </View>

        {showPassportCard && (
          <TouchableOpacity
            style={styles.passportCard}
            onPress={() => navigation.navigate('Passport', { userId: passportUserId })}
            accessibilityRole="button"
            accessibilityLabel={t('passport.view')}
            {...cardInnerActions([isOwnProfile && { name: 'share', label: t('passport.share'), onPress: () => setIsPassportShareOpen(true) }])}
          >
            <Text style={styles.passportCardIcon}>🛂</Text>
            <View style={styles.passportCardBody}>
              <Text style={styles.passportCardTitle}>{t('passport.title')}</Text>
              <Text style={styles.passportCardMeta}>
                {passportSummary.countryCount > 0
                  ? `${passportSummary.flagCodes.map(countryFlag).join(' ')}${passportSummary.hiddenCountries > 0 ? `  ${t('passport.moreCountries', { count: passportSummary.hiddenCountries })}` : ''}`
                  : t('passport.noCountriesYet')}
                {'  ·  '}
                {t('passport.collected', { earned: passportSummary.earnedCount, total: passportSummary.totalCount })}
              </Text>
              {passportSummary.nextGoal && (
                <Text style={styles.passportCardGoal}>
                  {BADGE_EMOJI[passportSummary.nextGoal.badgeId]}{' '}
                  {t(`badges.nextTip.${passportSummary.nextGoal.family}`, {
                    count: passportSummary.nextGoal.remaining,
                    next: t(`badges.${passportSummary.nextGoal.badgeId}.name`),
                  })}
                </Text>
              )}
            </View>
            {isOwnProfile && (
              <TouchableOpacity
                onPress={() => setIsPassportShareOpen(true)}
                style={styles.passportCardShare}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={t('passport.share')}
              >
                <Ionicons name="share-outline" size={20} color="#b08a45" />
              </TouchableOpacity>
            )}
            <Ionicons name="chevron-forward" size={16} color="#b08a45" />
          </TouchableOpacity>
        )}

      {/* About */}
      {!!user?.about && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('profile.about')}</Text>
          <Text style={styles.aboutText}>{user.about}</Text>
        </View>
      )}

      {/* Itineraries */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {isOwnProfile ? t('profile.myTrips') : t('profile.otherTrips')} ({itineraries.length})
          </Text>
          {/* The full list of my trips was only behind tapping the trips counter, which nothing says. */}
          {isOwnProfile && itineraries.length > 0 && (
            <TouchableOpacity onPress={() => navigation.navigate('MyItineraries')} accessibilityRole="button">
              <Text style={styles.seeAll}>{t('profile.seeAll')}</Text>
            </TouchableOpacity>
          )}
        </View>
        {isOwnProfile && (
          <View style={styles.visibilityToggle}>
            {[
              { val: 'all',     label: t('myItineraries.all') },
              { val: 'public',  label: '🌍 ' + t('myItineraries.public') },
              { val: 'private', label: '🔒 ' + t('myItineraries.private') },
            ].map(opt => (
              <TouchableOpacity
                key={opt.val}
                style={[styles.visBtn, visibility === opt.val && styles.visBtnActive]}
                onPress={() => setVisibility(opt.val)}
              >
                <Text style={[styles.visBtnText, visibility === opt.val && styles.visBtnTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {itineraries.length === 0 ? (
          <Text style={styles.emptyTrips}>
            {isOwnProfile ? t('profile.noTripsYet') : t('profile.noPublicTrips')}
          </Text>
        ) : (
          <View style={styles.compactGrid}>
            {itineraries.map(it => (
              <View key={it.id} style={styles.compactGridItem}>
                <ItineraryCard
                  itinerary={it}
                  compact
                  onPress={() => navigation.navigate('Itinerary', { id: it.id })}
                />
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Saved trips (own profile only), not shown while there is nothing saved. */}
      {isOwnProfile && isAuthenticated && (savedLoading || savedTrips.length > 0) && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {t('profile.savedTrips')} {savedTrips.length > 0 ? `(${savedTrips.length})` : ''}
            </Text>
            {savedTrips.length > 0 && (
              <TouchableOpacity onPress={() => navigation.navigate('Saved')}>
                <Text style={styles.seeAll}>{t('profile.seeAll')}</Text>
              </TouchableOpacity>
            )}
          </View>
          {savedLoading ? (
            <View style={styles.grid}>
              {Array.from({ length: 2 }, (_, i) => (
                <View key={i} style={styles.gridItem}><ItineraryCardSkeleton /></View>
              ))}
            </View>
          ) : (
            <View style={styles.grid}>
              {savedTrips.slice(0, 4).map(it => (
                <View key={it.id} style={styles.gridItem}>
                  <ItineraryCard
                    itinerary={it}
                    onPress={() => navigation.navigate('Itinerary', { id: it.id })}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
};


const UnauthView = ({ navigation, insets, t }) => {
  const BENEFITS = [
    { emoji: '✈️', titleKey: 'profile.benefit1Title', descKey: 'profile.benefit1Desc' },
    { emoji: '🔖', titleKey: 'profile.benefit2Title', descKey: 'profile.benefit2Desc' },
    { emoji: '👥', titleKey: 'profile.benefit3Title', descKey: 'profile.benefit3Desc' },
  ];

  return (
    <View style={styles.unauthRoot}>
      {/* Hero */}
      <LinearGradient
        colors={['#B5501B', '#93400F']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.unauthHero, { paddingTop: insets.top + 24 }]}
      >
        <Text style={styles.unauthHeroEmoji}>🌍</Text>
        <Text style={styles.unauthHeroTitle}>ToBeATraveller</Text>
        <Text style={styles.unauthHeroTagline}>
          {t('auth.taglineLogin')}
        </Text>
      </LinearGradient>

      {/* Benefits */}
      <View style={styles.unauthBody}>
        <Text style={styles.unauthBodyTitle}>{t('profile.joinCommunityTitle')}</Text>
        {BENEFITS.map((b, i) => (
          <View key={i} style={styles.unauthBenefit}>
            <Text style={styles.unauthBenefitEmoji}>{b.emoji}</Text>
            <View style={styles.unauthBenefitText}>
              <Text style={styles.unauthBenefitTitle}>{t(b.titleKey)}</Text>
              <Text style={styles.unauthBenefitDesc}>{t(b.descKey)}</Text>
            </View>
          </View>
        ))}

        {/* CTAs */}
        <TouchableOpacity
          style={styles.unauthPrimaryBtn}
          onPress={() => navigation.navigate('Register')}
          activeOpacity={0.85}
        >
          <Text style={styles.unauthPrimaryBtnText}>{t('profile.getStarted')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.unauthSecondaryBtn}
          onPress={() => navigation.navigate('Login')}
          activeOpacity={0.7}
        >
          <Text style={styles.unauthSecondaryBtnText}>
            {t('profile.alreadyHaveAccount')} <Text style={styles.unauthSignInAccent}>{t('auth.signInLink')}</Text>
          </Text>
        </TouchableOpacity>

        <View style={styles.unauthLinks}>
          {[
            { screen: 'Terms', labelKey: 'legalTerms.documentTitle' },
            { screen: 'PrivacyPolicy', labelKey: 'legalPrivacy.documentTitle' },
            { screen: 'Contact', labelKey: 'settings.contactUs' },
          ].map(({ screen, labelKey }) => (
            <TouchableOpacity key={screen} onPress={() => navigation.navigate(screen)} accessibilityRole="link">
              <Text style={styles.unauthLinkText}>{t(labelKey)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  errorScreen: { flex: 1, alignItems: 'center', paddingHorizontal: 24, backgroundColor: '#fff' },
  errorBackBtn: { position: 'absolute', left: 16, width: 40, padding: 4 },
  errorBackBtnText: { fontSize: 20, color: '#374151' },
  errorText: { textAlign: 'center', marginTop: 80, color: '#6b7280', fontSize: 15 },
  errorRetryBtn: { marginTop: 16, paddingVertical: 10, paddingHorizontal: 24, borderRadius: 999, backgroundColor: '#B5501B' },
  errorRetryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  container: { flex: 1, backgroundColor: '#f8fafc' },

  banner: { height: 110 },
  backBtn: {
    position: 'absolute', top: 8, left: 16,
    backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 18,
    width: 36, height: 36, alignItems: 'center', justifyContent: 'center',
  },
  backBtnText: { color: '#fff', fontSize: 18 },

  card: {
    backgroundColor: '#fff', marginHorizontal: 16,
    borderRadius: 16, marginTop: -24, paddingBottom: 16,
    ...shadow(4, 0.08, 12, 4),
  },
  cardTop: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', paddingHorizontal: 16, paddingTop: 12,
  },
  avatarWrapper: {
    marginTop: -36,
    borderWidth: 4, borderColor: '#fff', borderRadius: 44,
    ...shadow(2, 0.1, 8, 3),
  },
  avatar: { width: 80, height: 80, borderRadius: 40 },
  avatarFallback: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#B5501B', alignItems: 'center', justifyContent: 'center',
  },
  avatarInitial: { color: '#fff', fontSize: 32, fontWeight: '700' },

  // Wraps instead of running off the screen: "Profil bearbeiten" next to two icons does not fit on 360 px.
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 1, gap: 8, alignItems: 'center' },
  iconBtn: {
    width: 36, height: 36, borderRadius: 18,
    borderWidth: 1.5, borderColor: '#e5e7eb',
    alignItems: 'center', justifyContent: 'center',
  },
  primaryBtn: {
    backgroundColor: '#B5501B', borderRadius: 999,
    paddingVertical: 9, paddingHorizontal: 20,
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  secondaryBtn: {
    borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 999,
    paddingVertical: 9, paddingHorizontal: 20,
    backgroundColor: '#fff',
  },
  secondaryBtnText: { color: '#374151', fontWeight: '600', fontSize: 14 },
  btnDisabled: { opacity: 0.5 },

  userInfo: { paddingHorizontal: 16, paddingTop: 12 },
  displayName: { fontSize: 20, fontWeight: '800', color: '#111827' },
  usernameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  username: { fontSize: 14, color: '#6b7280' },
  followsYouBadge: {
    backgroundColor: '#f3f4f6', borderRadius: 999,
    paddingVertical: 2, paddingHorizontal: 8,
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  followsYouText: { fontSize: 11, color: '#6b7280', fontWeight: '500' },
  officialBadge: {
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: '#B5501B', alignItems: 'center', justifyContent: 'center',
  },
  officialText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  bio: { fontSize: 14, color: '#374151', marginTop: 8, lineHeight: 20 },

  passportCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 16, marginTop: 14, paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: '#d9a441',
    backgroundColor: '#fdf6e9',
  },
  passportCardIcon: { fontSize: 24 },
  passportCardBody: { flex: 1, gap: 2 },
  passportCardTitle: { fontSize: 14, fontWeight: '800', color: '#1b2a41' },
  passportCardMeta: { fontSize: 12, color: '#6b5d45' },
  passportCardGoal: { fontSize: 12, fontWeight: '600', color: '#B5501B' },
  passportCardShare: { padding: 4 },

  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  metaItem: { fontSize: 13, color: '#6b7280' },

  // A band under the name, set off from the bio and details below it.
  stats: {
    flexDirection: 'row', alignItems: 'center',
    marginTop: 12, paddingVertical: 10,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#f3f4f6',
  },
  stat: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: 28, backgroundColor: '#f3f4f6' },
  statNumber: { fontSize: 18, fontWeight: '800', color: '#111827' },
  statLabel: { fontSize: 12, color: '#6b7280', marginTop: 1 },

  completeness: {
    marginHorizontal: 16, marginTop: 14,
    padding: 12, backgroundColor: '#f8fafc',
    borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb',
  },
  completenessHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  completenessLabel: { fontSize: 13, color: '#374151', fontWeight: '600' },
  completenessPct: { fontSize: 13, color: '#B5501B', fontWeight: '700' },
  completenessTrack: {
    height: 6, backgroundColor: '#e5e7eb', borderRadius: 3, overflow: 'hidden',
  },
  completenessFill: { height: '100%', backgroundColor: '#B5501B', borderRadius: 3 },
  completenessNext: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  completenessTip: { fontSize: 13, color: '#B5501B', fontWeight: '600' },

  createBtn: {
    marginHorizontal: 16, marginTop: 14,
    backgroundColor: '#B5501B', borderRadius: 10,
    paddingVertical: 11, alignItems: 'center',
  },
  createBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  section: { marginHorizontal: 16, marginTop: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  seeAll: { fontSize: 13, color: '#B5501B', fontWeight: '600' },
  aboutText: { fontSize: 14, color: '#374151', lineHeight: 22 },
  emptyTrips: { color: '#6b7280', fontSize: 14 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridItem: { width: '47.5%' },
  compactGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  compactGridItem: { width: '31%' },

  visibilityToggle: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  visBtn: {
    borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 999,
    paddingVertical: 5, paddingHorizontal: 14,
  },
  visBtnActive: { borderColor: '#B5501B', backgroundColor: '#FFF0E8' },
  visBtnText: { fontSize: 13, fontWeight: '500', color: '#6b7280' },
  visBtnTextActive: { color: '#B5501B', fontWeight: '600' },

  // Unauth
  unauthRoot: { flex: 1, backgroundColor: '#fff' },
  unauthHero: {
    paddingHorizontal: 28, paddingBottom: 32,
    alignItems: 'flex-start',
  },
  unauthHeroEmoji: { fontSize: 36, marginBottom: 10 },
  unauthHeroTitle: {
    fontSize: 20, fontWeight: '800', color: '#fff',
    letterSpacing: -0.3, marginBottom: 10,
  },
  unauthHeroTagline: {
    fontSize: 28, fontWeight: '800', color: '#fff',
    lineHeight: 34, letterSpacing: -0.5,
  },
  unauthBody: {
    flex: 1, paddingHorizontal: 24, paddingTop: 28,
  },
  unauthBodyTitle: {
    fontSize: 18, fontWeight: '800', color: '#111827',
    marginBottom: 20,
  },
  unauthBenefit: {
    flexDirection: 'row', gap: 14,
    marginBottom: 20, alignItems: 'flex-start',
  },
  unauthBenefitEmoji: { fontSize: 26, marginTop: 1 },
  unauthBenefitText: { flex: 1 },
  unauthBenefitTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 2 },
  unauthBenefitDesc: { fontSize: 13, color: '#6b7280', lineHeight: 19 },
  unauthPrimaryBtn: {
    backgroundColor: '#B5501B', borderRadius: 999,
    paddingVertical: 15, alignItems: 'center',
    marginTop: 12,
  },
  unauthPrimaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  unauthSecondaryBtn: { paddingVertical: 14, alignItems: 'center' },
  unauthSecondaryBtnText: { fontSize: 14, color: '#6b7280' },
  unauthLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginTop: 20 },
  unauthLinkText: { fontSize: 12, color: '#6b7280', textDecorationLine: 'underline' },
  unauthSignInAccent: { color: '#B5501B', fontWeight: '600' },
});

export default ProfileScreen;
