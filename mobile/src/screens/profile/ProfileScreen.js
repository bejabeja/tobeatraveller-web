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
  countryFlag, filterItineraries, stampsLine, summarizePassport,
  blockUser, followUser, getBlockStatus, getItinerariesByUserId, getUserById, getUserFavorites, unblockUser,
  selectAuthUser, selectIsAuthenticated, selectMe, selectMyItineraries,
  PASSPORT_SHARE_SOURCES, RECAP_SOURCES, setUserInfo, unfollowUser, selectMyItinerariesLoaded,
  getMyReferralInfo, profileShareUrl, ANALYTICS_EVENTS,
} from '@tobeatraveller/shared';
import { cardInnerActions } from '../../utils/accessibility';
import { trackEvent } from '../../utils/analytics';
import ItineraryCard from '../../components/ItineraryCard';
import { ItineraryCardSkeleton, ProfileSkeleton } from '../../components/Skeleton';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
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
            <Ionicons name="chevron-back" size={24} color={THEME.text} />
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
      <View
        style={[styles.banner, canGoBack && { paddingTop: insets.top + 8 }]}
      >
        {canGoBack && (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityLabel={t('common.back')}
          >
            <Ionicons name="chevron-back" size={24} color={THEME.text} />
          </TouchableOpacity>
        )}
      </View>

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
              <Ionicons name="share-outline" size={18} color={THEME.paragraph} />
            </TouchableOpacity>
            {isOwnProfile ? (
              <>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => navigation.navigate('EditProfile')}
                >
                  <Text style={styles.secondaryBtnText}>{t('profile.editProfile')}</Text>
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
                    <Ionicons name="ellipsis-horizontal" size={16} color={THEME.paragraph} />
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
              <View style={styles.officialBadge}><Ionicons name="checkmark" size={12} color="#fff" /></View>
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
              <Text style={styles.metaItem}>{user.location}</Text>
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
              <Ionicons name="chevron-forward" size={14} color={COLORS.accent} />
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
            <Ionicons name="ribbon-outline" size={26} color={COLORS.accent} />
            <View style={styles.passportCardBody}>
              <Text style={styles.passportCardTitle}>{t('passport.title')}</Text>
              <Text style={styles.passportCardMeta}>
                {passportSummary.countryCount > 0
                  ? `${passportSummary.flagCodes.map(countryFlag).join(' ')}${passportSummary.hiddenCountries > 0 ? `  ${t('passport.moreCountries', { count: passportSummary.hiddenCountries })}` : ''}`
                  : t('passport.noCountriesYet')}
                {'  ·  '}
                {stampsLine(t, passportSummary.earnedCount, passportSummary.totalCount, isOwnProfile)}
              </Text>
              {passportSummary.nextGoal && (
                <Text style={styles.passportCardGoal}>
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
                <Ionicons name="share-outline" size={20} color={THEME.secondary} />
              </TouchableOpacity>
            )}
            <Ionicons name="chevron-forward" size={16} color={THEME.secondary} />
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
              { val: 'all', label: t('myItineraries.all') },
              { val: 'public', label: t('myItineraries.public') },
              { val: 'private', label: t('myItineraries.private') },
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
    { icon: 'map-outline', titleKey: 'profile.benefit1Title', descKey: 'profile.benefit1Desc' },
    { icon: 'bookmark-outline', titleKey: 'profile.benefit2Title', descKey: 'profile.benefit2Desc' },
    { icon: 'people-outline', titleKey: 'profile.benefit3Title', descKey: 'profile.benefit3Desc' },
  ];

  return (
    <View style={styles.unauthRoot}>
      {/* Hero */}
      <View
        style={[styles.unauthHero, { paddingTop: insets.top + 24 }]}
      >
        <Text style={styles.unauthHeroTitle}>ToBeATraveller</Text>
        <Text style={styles.unauthHeroTagline}>
          {t('auth.taglineLogin')}
        </Text>
      </View>

      {/* Benefits */}
      <View style={styles.unauthBody}>
        <Text style={styles.unauthBodyTitle}>{t('profile.joinCommunityTitle')}</Text>
        {BENEFITS.map((b, i) => (
          <View key={i} style={styles.unauthBenefit}>
            <Ionicons name={b.icon} size={24} color={COLORS.accent} />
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
  errorScreen: { flex: 1, alignItems: 'center', paddingHorizontal: 24, backgroundColor: THEME.page },
  errorBackBtn: { position: 'absolute', left: 6, width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
  errorText: { textAlign: 'center', marginTop: 80, color: THEME.secondary, fontSize: TEXT.body },
  errorRetryBtn: { marginTop: 16, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 24, borderRadius: RADIUS.control, backgroundColor: COLORS.primary },
  errorRetryBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
  container: { flex: 1, backgroundColor: THEME.page },

  banner: { height: 110, backgroundColor: THEME.accentLight },
  backBtn: {
    position: 'absolute', top: 8, left: 6,
    width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center',
  },

  card: {
    backgroundColor: THEME.surface, marginHorizontal: 16,
    borderRadius: RADIUS.card, marginTop: -24, paddingBottom: 16,
  },
  cardTop: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', paddingHorizontal: 16, paddingTop: 12,
  },
  avatarWrapper: {
    marginTop: -36,
    borderWidth: 4, borderColor: THEME.surface, borderRadius: 44,
  },
  avatar: { width: 80, height: 80, borderRadius: 40 },
  avatarFallback: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center',
  },
  avatarInitial: { color: '#fff', fontSize: 32, fontWeight: '700' },

  // Wraps instead of running off the screen: "Profil bearbeiten" next to two icons does not fit on 360 px.
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 1, gap: 8, alignItems: 'center' },
  iconBtn: {
    width: TOUCH_SIZE, height: TOUCH_SIZE, borderRadius: RADIUS.control,
    borderWidth: 1.5, borderColor: THEME.control,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 20,
  },
  primaryBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
  secondaryBtn: {
    borderWidth: 1.5, borderColor: THEME.control, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 20,
    backgroundColor: THEME.surface,
  },
  secondaryBtnText: { color: THEME.paragraph, fontWeight: '600', fontSize: TEXT.small },
  btnDisabled: { opacity: 0.5 },

  userInfo: { paddingHorizontal: 16, paddingTop: 12 },
  displayName: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text },
  usernameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  username: { fontSize: TEXT.small, color: THEME.secondary },
  followsYouBadge: {
    backgroundColor: THEME.surfaceMuted, borderRadius: RADIUS.pill,
    paddingVertical: 2, paddingHorizontal: 8,
    borderWidth: 1, borderColor: THEME.line,
  },
  followsYouText: { fontSize: TEXT.label, color: THEME.secondary, fontWeight: '500' },
  officialBadge: {
    width: 18, height: 18, borderRadius: RADIUS.control,
    backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center',
  },
  bio: { fontSize: TEXT.small, color: THEME.paragraph, marginTop: 8, lineHeight: 20 },

  passportCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 16, marginTop: 14, paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: RADIUS.card, backgroundColor: THEME.surface,
  },
  passportCardBody: { flex: 1, gap: 2 },
  passportCardTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text },
  passportCardMeta: { fontSize: TEXT.label, color: THEME.secondary },
  passportCardGoal: { fontSize: TEXT.label, fontWeight: '600', color: COLORS.accent },
  passportCardShare: { width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },

  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  metaItem: { fontSize: TEXT.small, color: THEME.secondary },

  // A band under the name, set off from the bio and details below it.
  stats: {
    flexDirection: 'row', alignItems: 'center',
    marginTop: 12, paddingVertical: 10,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: THEME.line,
  },
  stat: { flex: 1, minHeight: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
  statDivider: { width: 1, height: 28, backgroundColor: THEME.line },
  statNumber: { fontSize: TEXT.subsection, fontWeight: '700', color: THEME.text },
  statLabel: { fontSize: TEXT.label, color: THEME.secondary, marginTop: 1 },

  completeness: {
    marginHorizontal: 16, marginTop: 14, paddingTop: 14,
    borderTopWidth: 1, borderTopColor: THEME.line,
  },
  completenessHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  completenessLabel: { fontSize: TEXT.small, color: THEME.paragraph, fontWeight: '600' },
  completenessPct: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '700' },
  completenessTrack: {
    height: 6, backgroundColor: THEME.line, borderRadius: 3, overflow: 'hidden',
  },
  completenessFill: { height: '100%', backgroundColor: COLORS.accent, borderRadius: 3 },
  completenessNext: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TOUCH_SIZE },
  completenessTip: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600' },


  section: { marginHorizontal: 16, marginTop: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  sectionTitle: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text },
  seeAll: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600', paddingVertical: 13 },
  aboutText: { marginTop: 4, fontSize: TEXT.body, color: THEME.paragraph, lineHeight: 22 },
  emptyTrips: { color: THEME.secondary, fontSize: TEXT.small },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridItem: { width: '47.5%' },
  compactGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  compactGridItem: { width: '31%' },

  visibilityToggle: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  visBtn: {
    borderWidth: 1.5, borderColor: THEME.control, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 14,
  },
  visBtnActive: { borderColor: COLORS.accent, backgroundColor: THEME.accentLight },
  visBtnText: { fontSize: TEXT.small, fontWeight: '500', color: THEME.secondary },
  visBtnTextActive: { color: COLORS.accent, fontWeight: '600' },

  // Unauth
  unauthRoot: { flex: 1, backgroundColor: THEME.page },
  unauthHero: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 28, paddingBottom: 32,
    alignItems: 'flex-start',
  },
  unauthHeroTitle: {
    fontSize: TEXT.section, fontWeight: '700', color: '#fff',
    letterSpacing: -0.3, marginBottom: 10,
  },
  unauthHeroTagline: {
    fontSize: 28, fontWeight: '700', color: '#fff',
    lineHeight: 34, letterSpacing: -0.5,
  },
  unauthBody: {
    flex: 1, paddingHorizontal: 24, paddingTop: 28,
  },
  unauthBodyTitle: {
    fontSize: TEXT.subsection, fontWeight: '700', color: THEME.text,
    marginBottom: 20,
  },
  unauthBenefit: {
    flexDirection: 'row', gap: 14,
    marginBottom: 20, alignItems: 'flex-start',
  },
  unauthBenefitText: { flex: 1 },
  unauthBenefitTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text, marginBottom: 2 },
  unauthBenefitDesc: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 19 },
  unauthPrimaryBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
    marginTop: 12,
  },
  unauthPrimaryBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },
  unauthSecondaryBtn: { paddingVertical: 14, alignItems: 'center' },
  unauthSecondaryBtnText: { fontSize: TEXT.small, color: THEME.secondary },
  unauthLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginTop: 20 },
  unauthLinkText: { fontSize: TEXT.label, color: THEME.secondary, textDecorationLine: 'underline' },
  unauthSignInAccent: { color: COLORS.accent, fontWeight: '600' },
});

export default ProfileScreen;
