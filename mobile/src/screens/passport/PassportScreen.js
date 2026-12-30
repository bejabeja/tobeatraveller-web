import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  ANALYTICS_EVENTS, BADGE_EMOJI, BADGE_FAMILY_ORDER, MOMENT_KINDS, PASSPORT_SHARE_MOMENT, PASSPORT_SHARE_SOURCES,
  PASSPORT_SHARE_WITH_ACHIEVEMENTS, PASSPORT_START_STEPS, PASSPORT_VIEWERS, RECAP_SOURCES, isPassportUnstarted,
  findPassportMoment,
  countryFlag, countryName, passportStampStyle, selectAuthUser, stampsLine,
} from '@tobeatraveller/shared';
import CountryPickerModal from '../../components/CountryPickerModal';
import MomentShareModal from '../../components/MomentShareModal';
import RecapBanner from '../../components/RecapBanner';
import PassportShareModal from '../../components/PassportShareModal';
import PassportMap from '../../components/PassportMap';
import { usePassportLeaderboard } from '../../hooks/usePassportLeaderboard';
import { useUserPassport } from '../../hooks/useUserPassport';
import { trackEvent } from '../../utils/analytics';
import { SkeletonBox } from '../../components/Skeleton';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

// "2026-03-01" is a calendar date, not an instant: parsed as local so it
// never shifts to the previous month in timezones west of UTC.
const parseDate = (value) => {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(value);
};

const AchievementStamp = ({ achievement, language, t }) => {
  const { id, earnedAt, current, threshold, isPrivate, visibleToOthers } = achievement;
  const earned = Boolean(earnedAt);
  const progress = current != null ? Math.min(current, threshold) : null;

  return (
    <View style={styles.stamp}>
      {/* A stamp still to get shows its own icon, faded: the lock is kept
          for what only the owner sees. */}
      <View
        style={[styles.seal, !earned && styles.sealLocked]}
        {...(earned ? {} : { accessible: true, accessibilityRole: 'image', accessibilityLabel: t('passport.locked') })}
      >
        {earned && <View style={styles.sealInnerRing} pointerEvents="none" />}
        <Text style={[styles.sealEmoji, !earned && styles.sealEmojiLocked]}>{BADGE_EMOJI[id]}</Text>
      </View>
      <Text style={[styles.stampName, !earned && styles.stampNameLocked]} numberOfLines={2}>
        {t(`badges.${id}.name`)}
      </Text>
      <Text style={styles.stampDetail} numberOfLines={2}>
        {earned
          ? t('passport.earnedOn', { date: parseDate(earnedAt).toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' }) })
          : t(`badges.${id}.goal`)}
      </Text>
      {!earned && progress != null && (
        <View style={styles.progress} accessibilityLabel={`${progress} / ${threshold}`}>
          <View style={[styles.progressFill, { width: `${(progress / threshold) * 100}%` }]} />
          <Text style={styles.progressLabel}>{progress} / {threshold}</Text>
        </View>
      )}
      {/* Only the owner sees it as earned: a private family, or one others see locked. */}
      {earned && (isPrivate || visibleToOthers === false) && (
        <View style={styles.privateIcon} accessible accessibilityLabel={t('badges.onlyYou')}>
          <Ionicons name="lock-closed-outline" size={14} color={THEME.secondary} />
        </View>
      )}
    </View>
  );
};

const CountryStamp = ({ country, language, t }) => {
  const { color, rotation } = passportStampStyle(country.code);
  return (
    <View style={[styles.country, { borderColor: color, transform: [{ rotate: `${rotation}deg` }] }]}>
      <Text style={styles.countryFlag}>{countryFlag(country.code)}</Text>
      <Text style={[styles.countryName, { color }]} numberOfLines={2}>
        {countryName(country.code, language).toUpperCase()}
      </Text>
      <Text style={[styles.countryDate, { color }]}>
        {parseDate(country.firstVisitedOn).toLocaleDateString(language, { month: 'short', year: 'numeric' }).toUpperCase()}
      </Text>
      {country.isPrivate && (
        <View style={styles.privateIcon} accessible accessibilityLabel={t('badges.onlyYou')}>
          <Ionicons name="lock-closed-outline" size={14} color={THEME.secondary} />
        </View>
      )}
    </View>
  );
};

// A country the user marked themselves: an outline stamp, apart from the
// inked ones their activity earned.
const DeclaredCountryStamp = ({ code, language, t }) => (
  <View style={styles.declaredCountry} accessible accessibilityLabel={`${countryName(code, language)}, ${t('passport.declaredStampLabel')}`}>
    <Text style={styles.countryFlag}>{countryFlag(code)}</Text>
    <Text style={[styles.countryName, styles.declaredCountryName]} numberOfLines={2}>
      {countryName(code, language).toUpperCase()}
    </Text>
  </View>
);

const MAX_COMMON_FLAGS = 12;

// For a member looking at someone else's passport: what they share, and how
// many of theirs are still to visit, as a friendly challenge.
// Shown to the owner until their first stamp: how to get it, and honest
// about which way earns one (marked countries show but don't).
const PassportStart = ({ navigation, onDeclare, t }) => {
  const go = (step, screen) => {
    trackEvent(ANALYTICS_EVENTS.PASSPORT_START_STEP_CLICKED, { step });
    if (screen) navigation.navigate(screen);
    else onDeclare();
  };

  return (
    <View style={styles.start}>
      <Text style={styles.startTitle} accessibilityRole="header">{t('passport.startTitle')}</Text>
      <Text style={styles.startIntro}>{t('passport.startIntro')}</Text>
      <TouchableOpacity style={styles.startStep} onPress={() => go(PASSPORT_START_STEPS.TRIP, 'CreateItinerary')} accessibilityRole="button">
        <View style={styles.startNumber}><Text style={styles.startNumberText}>1</Text></View>
        <View style={styles.startText}>
          <Text style={styles.startStepTitle}>{t('passport.startTrip')}</Text>
          <Text style={styles.startStepHint}>{t('passport.startTripHint')}</Text>
        </View>
      </TouchableOpacity>
      <View style={styles.startStep}>
        <View style={styles.startNumber}><Text style={styles.startNumberText}>2</Text></View>
        <View style={styles.startText}>
          <Text style={styles.startStepTitle}>{t('passport.startLog')}</Text>
          <Text style={styles.startStepHint}>{t('passport.startLogHint')}</Text>
          <View style={styles.startLinks}>
            <TouchableOpacity style={styles.startLink} onPress={() => go(PASSPORT_START_STEPS.VAN_LOG, 'VanLog')} accessibilityRole="button">
              <Text style={styles.startLinkText}>{t('nav.vanLog')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.startLink} onPress={() => go(PASSPORT_START_STEPS.DIARY, 'LifeDiary')} accessibilityRole="button">
              <Text style={styles.startLinkText}>{t('nav.lifeDiary')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      <TouchableOpacity style={styles.startStep} onPress={() => go(PASSPORT_START_STEPS.DECLARE)} accessibilityRole="button">
        <View style={styles.startNumber}><Text style={styles.startNumberText}>3</Text></View>
        <View style={styles.startText}>
          <Text style={styles.startStepTitle}>{t('passport.startDeclare')}</Text>
          <Text style={styles.startStepHint}>{t('passport.startDeclareHint')}</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const CountriesInCommon = ({ comparison, t }) => {
  const { inCommon, onlyTheirs } = comparison;
  // Nothing to compare against: "you've been to all of theirs" would be nonsense.
  if (inCommon.length === 0 && onlyTheirs.length === 0) return null;
  return (
    <View style={styles.compare}>
      <Text style={styles.compareTitle}>
        {inCommon.length > 0 ? t('passport.compareInCommon', { count: inCommon.length }) : t('passport.compareNone')}
      </Text>
      {inCommon.length > 0 && (
        <Text style={styles.compareFlags}>
          {inCommon.slice(0, MAX_COMMON_FLAGS).map(countryFlag).join(' ')}
          {inCommon.length > MAX_COMMON_FLAGS ? ` ${t('passport.moreCountries', { count: inCommon.length - MAX_COMMON_FLAGS })}` : ''}
        </Text>
      )}
      <Text style={styles.compareMissing}>
        {onlyTheirs.length > 0 ? t('passport.compareMissing', { count: onlyTheirs.length }) : t('passport.compareAllVisited')}
      </Text>
    </View>
  );
};

// The owner among the people they follow, by countries from public trips.
// Their own private countries (private trips, expenses, diary) never rank anyone, so the
// countries above can be more than their row here: `privateCountries` says how many and why.
const PassportLeaderboard = ({ navigation, privateCountries, t }) => {
  const { leaderboard, loading, error, reload } = usePassportLeaderboard(true);
  if (loading) return null;

  return (
    <View>
      <Text style={styles.sectionTitle}>{t('passport.leaderboardTitle')}</Text>
      <Text style={styles.sectionHint}>{t('passport.leaderboardHint')}</Text>
      {error && (
        <View accessibilityRole="alert">
          <Text style={styles.sectionHint}>{t('passport.leaderboardError')}</Text>
          <TouchableOpacity onPress={reload} accessibilityRole="button">
            <Text style={styles.leaderboardRetry}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      )}
      {leaderboard && !leaderboard.followsAnyone && (
        <TouchableOpacity onPress={() => navigation.navigate('Community')} accessibilityRole="link">
          <Text style={styles.sectionHint}>
            {t('passport.leaderboardEmpty')} <Text style={styles.leaderboardExplore}>{t('passport.leaderboardExplore')}</Text>
          </Text>
        </TouchableOpacity>
      )}
      {leaderboard?.followsAnyone && leaderboard.entries.map(({ user, countries, rank, isMe }) => (
        <TouchableOpacity
          key={user.id}
          style={[styles.leaderboardRow, isMe && styles.leaderboardRowMe]}
          // push, not navigate: from one passport to another of the same screen.
          // Their own row does nothing: it would stack their passport again.
          onPress={() => {
            trackEvent(ANALYTICS_EVENTS.PASSPORT_LEADERBOARD_CLICKED, { rank });
            navigation.push('Passport', { userId: user.id });
          }}
          disabled={isMe}
          accessibilityRole={isMe ? undefined : 'button'}
          accessibilityLabel={`${rank}. ${isMe ? t('passport.leaderboardYou') : `@${user.username}`}, ${t('passport.countriesCount', { count: countries })}`}
        >
          <Text style={styles.leaderboardRank}>{rank}</Text>
          {user.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.leaderboardAvatar} />
          ) : (
            <View style={[styles.leaderboardAvatar, styles.leaderboardAvatarFallback]}>
              <Text style={styles.leaderboardAvatarInitial}>{user.username?.charAt(0).toUpperCase() || '?'}</Text>
            </View>
          )}
          <Text style={[styles.leaderboardName, isMe && styles.leaderboardNameMe]} numberOfLines={1}>
            {isMe ? t('passport.leaderboardYou') : `@${user.username}`}
          </Text>
          <Text style={styles.leaderboardCount}>{t('passport.countriesCount', { count: countries })}</Text>
        </TouchableOpacity>
      ))}
      {leaderboard?.followsAnyone && privateCountries > 0 && (
        <Text style={styles.sectionHint}>{t('passport.leaderboardPrivateNote', { count: privateCountries })}</Text>
      )}
    </View>
  );
};

const PassportScreen = ({ navigation, route }) => {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const authUser = useSelector(selectAuthUser);
  const userId = route.params?.userId;
  const { passport, loading, error, reload } = useUserPassport(userId);
  const [isDeclaredOpen, setIsDeclaredOpen] = useState(false);
  const isOwner = authUser?.id === userId;
  const language = i18n.language;
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [shareWithAchievements, setShareWithAchievements] = useState(false);
  const [shareSource, setShareSource] = useState(PASSPORT_SHARE_SOURCES.PASSPORT_PAGE);
  const trackedViewRef = useRef(null);

  // Once per passport opened, as on the web (a member here is always signed in).
  useEffect(() => {
    if (!passport || trackedViewRef.current === userId) return;
    trackedViewRef.current = userId;
    trackEvent(ANALYTICS_EVENTS.PASSPORT_VIEWED, { viewer: isOwner ? PASSPORT_VIEWERS.OWNER : PASSPORT_VIEWERS.MEMBER, from_shared_link: false });
  }, [passport, userId, isOwner]);
  const [moment, setMoment] = useState(null);
  const shareRequest = route.params?.share;

  // Coming from a new country or badge notification: open the card of that
  // country or badge (or the whole passport's sheet if it can't be found)
  // right away, then clear the params so coming back doesn't open it again.
  // A moment waits for the passport, which says whether it's private.
  const momentCountry = route.params?.country;
  const momentBadge = route.params?.badge;
  useEffect(() => {
    if (!shareRequest || !isOwner) return;
    if (shareRequest === PASSPORT_SHARE_MOMENT && !passport) return;
    const momentFound = shareRequest === PASSPORT_SHARE_MOMENT
      ? findPassportMoment(passport, { countryCode: momentCountry, badgeId: momentBadge })
      : null;
    if (momentFound) {
      setMoment(momentFound);
    } else {
      setShareWithAchievements(shareRequest === PASSPORT_SHARE_WITH_ACHIEVEMENTS || Boolean(momentBadge));
      setShareSource(PASSPORT_SHARE_SOURCES.NOTIFICATION);
      setIsShareOpen(true);
    }
    navigation.setParams({ share: undefined, country: undefined, badge: undefined });
  }, [shareRequest, isOwner, passport, momentCountry, momentBadge, navigation]);

  const shareWholePassport = () => {
    setShareWithAchievements(moment?.kind === MOMENT_KINDS.BADGE);
    setShareSource(PASSPORT_SHARE_SOURCES.NOTIFICATION);
    setMoment(null);
    setIsShareOpen(true);
  };

  const openShare = () => {
    setShareWithAchievements(false);
    setShareSource(PASSPORT_SHARE_SOURCES.PASSPORT_PAGE);
    setIsShareOpen(true);
  };

  const title = isOwner
    ? t('passport.ownTitle')
    : passport ? t('passport.ofUser', { username: passport.owner.username }) : t('passport.title');

  const earnedCount = passport?.achievements.filter(achievement => achievement.earnedAt).length ?? 0;
  const declaredCodes = (passport?.declaredCountries ?? []).map(country => country.code);
  const hasPrivateStamps = (passport?.achievements ?? []).some(({ earnedAt, isPrivate, visibleToOthers }) => earnedAt && (isPrivate || visibleToOthers === false));
  const families = BADGE_FAMILY_ORDER
    .map(family => ({ family, stamps: passport?.achievements.filter(achievement => achievement.family === family) ?? [] }))
    .filter(({ stamps }) => stamps.length > 0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{t('passport.title')}</Text>
        {isOwner && passport && (
          <TouchableOpacity
            onPress={openShare}
            style={styles.shareBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={t('passport.share')}
          >
            <Ionicons name="share-outline" size={22} color={THEME.paragraph} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.content} accessibilityState={{ busy: true }}>
          <SkeletonBox style={styles.coverSkeleton} />
          <SkeletonBox style={styles.sectionSkeleton} />
        </View>
      ) : error || !passport ? (
        <>
          <Text style={styles.errorText}>{t('passport.loadError')}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={reload} accessibilityRole="button">
            <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          {isOwner && <RecapBanner onPress={() => navigation.navigate('Recap', { from: RECAP_SOURCES.PASSPORT })} />}

          <View style={styles.cover}>
            <Text style={styles.coverKicker}>{t('passport.title').toUpperCase()} · TOBEATRAVELLER</Text>
            <Text style={styles.coverTitle}>{title}</Text>
            <Text style={styles.coverStats}>
              {stampsLine(t, earnedCount, passport.achievements.length, isOwner)}
              {' · '}
              {t('passport.countriesCount', { count: passport.countries.length })}
            </Text>
          </View>

          {isOwner && isPassportUnstarted(passport) && (
            <PassportStart navigation={navigation} onDeclare={() => setIsDeclaredOpen(true)} t={t} />
          )}
          {passport.comparison && <CountriesInCommon comparison={passport.comparison} t={t} />}

          <View>
            <Text style={styles.sectionTitle}>{t('passport.countries')}</Text>
            {isOwner && <Text style={styles.sectionHint}>{t('passport.countriesHowTo')}</Text>}
            <PassportMap passport={passport} />
            {passport.countries.length > 0 ? (
              <View style={styles.grid}>
                {passport.countries.map(country => (
                  <CountryStamp key={country.code} country={country} language={language} t={t} />
                ))}
              </View>
            ) : (
              <Text style={styles.sectionHint}>
                {isOwner ? t('passport.emptyCountriesOwn') : t('passport.emptyCountriesOther')}
              </Text>
            )}
          </View>

          {(isOwner || declaredCodes.length > 0) && (
            <View>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, styles.sectionHeaderTitle]}>
                  {isOwner ? t('passport.declaredTitleOwn') : t('passport.declaredTitleOther')}
                </Text>
                {isOwner && (
                  <TouchableOpacity onPress={() => setIsDeclaredOpen(true)} style={styles.declaredEdit} accessibilityRole="button">
                    <Text style={styles.declaredEditText}>
                      {declaredCodes.length > 0 ? t('passport.declaredEdit') : t('passport.declaredAdd')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              {isOwner && (
                <Text style={styles.sectionHint}>
                  {declaredCodes.length > 0 ? t('passport.declaredHint') : t('passport.declaredEmptyOwn')}
                </Text>
              )}
              {declaredCodes.length > 0 && (
                <View style={styles.grid}>
                  {declaredCodes.map(code => <DeclaredCountryStamp key={code} code={code} language={language} t={t} />)}
                </View>
              )}
            </View>
          )}

          {isOwner && <PassportLeaderboard navigation={navigation} privateCountries={passport.countries.filter((country) => country.isPrivate).length} t={t} />}

          <View>
            <Text style={styles.sectionTitle}>{t('passport.achievements')}</Text>
            {hasPrivateStamps && (
              <View style={styles.privateLegend}>
                <Ionicons name="lock-closed-outline" size={12} color={THEME.secondary} />
                <Text style={[styles.sectionHint, styles.privateLegendText]}>{t('passport.privateStampsLegend')}</Text>
              </View>
            )}
            {families.map(({ family, stamps }) => (
              <View key={family}>
                <Text style={styles.familyTitle}>{t(`passport.family.${family}`).toUpperCase()}</Text>
                <View style={styles.grid}>
                  {stamps.map(achievement => (
                    <AchievementStamp key={achievement.id} achievement={achievement} language={language} t={t} />
                  ))}
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {isOwner && passport && (
        <CountryPickerModal
          visible={isDeclaredOpen}
          onClose={() => setIsDeclaredOpen(false)}
          onSaved={(codes) => {
            trackEvent(ANALYTICS_EVENTS.PASSPORT_COUNTRIES_DECLARED, { stage: PASSPORT_VIEWERS.OWNER, count: codes.length });
            setIsDeclaredOpen(false);
            reload();
          }}
          initialSelected={declaredCodes}
          lockedCodes={passport.countries.map(country => country.code)}
        />
      )}

      {isOwner && (
        <MomentShareModal
          moment={moment}
          owner={authUser}
          visible={Boolean(moment)}
          onClose={() => setMoment(null)}
          onShareWholePassport={shareWholePassport}
        />
      )}
      {isOwner && (
        <PassportShareModal
          userId={userId}
          visible={isShareOpen}
          onClose={() => setIsShareOpen(false)}
          initialIncludeAchievements={shareWithAchievements}
          source={shareSource}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: THEME.page,
  },
  backBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: TEXT.card, fontWeight: '700', color: THEME.text },
  shareBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  // As tall as the cover and the countries' map, so nothing moves when they arrive.
  coverSkeleton: { height: 112, borderRadius: RADIUS.card },
  sectionSkeleton: { height: 360, borderRadius: RADIUS.card },
  errorText: { margin: 24, marginBottom: 12, textAlign: 'center', color: THEME.error },
  retryBtn: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 24 },
  retryBtnText: { color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small },
  content: { padding: 16, gap: 28 },

  cover: { gap: 4 },
  coverKicker: { fontSize: TEXT.label, fontWeight: '700', letterSpacing: 1, color: COLORS.accent },
  coverTitle: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  coverStats: { fontSize: TEXT.small, color: THEME.secondary },

  start: { gap: 8 },
  startTitle: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text },
  startIntro: { fontSize: TEXT.small, lineHeight: 18, color: THEME.secondary },
  startStep: {
    flexDirection: 'row', gap: 12, padding: 16, borderRadius: RADIUS.card, backgroundColor: THEME.surface,
  },
  // A View, not a Text: iOS doesn't round a Text's border reliably.
  startNumber: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: THEME.accentLight,
    alignItems: 'center', justifyContent: 'center',
  },
  startNumberText: { fontSize: TEXT.small, fontWeight: '700', color: COLORS.accent },
  startText: { flex: 1, gap: 2 },
  startStepTitle: { fontSize: TEXT.body, fontWeight: '600', color: THEME.text },
  startStepHint: { fontSize: TEXT.small, lineHeight: 19, color: THEME.secondary },
  startLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  startLink: { minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 14, borderRadius: RADIUS.control, borderWidth: 1.5, borderColor: COLORS.accent },
  startLinkText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },

  sectionTitle: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  compare: { gap: 4, padding: 16, borderRadius: RADIUS.card, backgroundColor: THEME.accentLight },
  compareTitle: { fontSize: TEXT.card, fontWeight: '600', color: THEME.text },
  compareFlags: { fontSize: TEXT.section, lineHeight: 28 },
  compareMissing: { fontSize: TEXT.small, color: THEME.paragraph },
  leaderboardExplore: { color: COLORS.accent, fontWeight: '700' },
  leaderboardRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginTop: 8,
    paddingHorizontal: 16, borderRadius: RADIUS.card, backgroundColor: THEME.surface,
  },
  leaderboardRowMe: { backgroundColor: THEME.accentLight },
  leaderboardRank: { width: 22, textAlign: 'center', fontSize: TEXT.body, fontWeight: '700', color: THEME.text },
  leaderboardAvatar: { width: 36, height: 36, borderRadius: 18 },
  leaderboardAvatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.accent },
  leaderboardAvatarInitial: { color: '#fff', fontWeight: '700', fontSize: TEXT.small },
  leaderboardName: { flex: 1, fontSize: TEXT.body, color: THEME.text },
  leaderboardNameMe: { fontWeight: '700' },
  leaderboardCount: { fontSize: TEXT.small, color: THEME.paragraph },
  sectionHeaderTitle: { flex: 1 },
  declaredEdit: { minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 8 },
  declaredEditText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
  // Marked by the user, not earned: dashed and faded, without date or tilt.
  declaredCountry: {
    width: '30%', minWidth: 96, alignItems: 'center', gap: 2,
    paddingVertical: 10, paddingHorizontal: 4,
    borderWidth: 2, borderStyle: 'dashed', borderColor: THEME.control, borderRadius: RADIUS.control,
  },
  declaredCountryName: { color: THEME.secondary },
  leaderboardRetry: { paddingVertical: 12, fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
  sectionHint: { marginTop: 4, fontSize: TEXT.small, lineHeight: 20, color: THEME.secondary },
  privateLegend: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  privateLegendText: { marginTop: 0 },
  familyTitle: { marginTop: 20, marginBottom: 4, fontSize: TEXT.label, fontWeight: '700', letterSpacing: 1, color: COLORS.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },

  stamp: { width: '30%', minWidth: 96, alignItems: 'center', gap: 4 },
  // An ink seal: solid outer ring and a dashed inner one, like a rubber stamp.
  seal: {
    width: 76, height: 76, borderRadius: 38,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: COLORS.accent, backgroundColor: THEME.surface,
    transform: [{ rotate: '-6deg' }],
  },
  sealInnerRing: {
    position: 'absolute', top: 4, left: 4, right: 4, bottom: 4,
    borderRadius: 34, borderWidth: 1.5, borderStyle: 'dashed', borderColor: THEME.control,
  },
  sealLocked: {
    borderWidth: 2, borderStyle: 'dashed', borderColor: THEME.control,
    backgroundColor: 'transparent', transform: [],
  },
  // Counter-rotated so the icon stays upright inside the tilted seal.
  sealEmoji: { fontSize: 32, textAlign: 'center', transform: [{ rotate: '6deg' }] },
  sealEmojiLocked: { fontSize: TEXT.page, opacity: 0.3, transform: [] },
  // Stamps in a row stretch to its height; with the name always taking two
  // lines and the progress bar at the bottom, every stamp's parts line up.
  stampName: {
    minHeight: 32, lineHeight: 16, fontSize: TEXT.label, fontWeight: '700',
    color: THEME.text, textAlign: 'center', textAlignVertical: 'center',
  },
  stampNameLocked: { color: THEME.secondary },
  stampDetail: { fontSize: TEXT.label, color: THEME.secondary, textAlign: 'center' },
  progress: {
    marginTop: 'auto', width: '100%', maxWidth: 96, height: 16, borderRadius: RADIUS.pill,
    backgroundColor: THEME.line, overflow: 'hidden', justifyContent: 'center',
  },
  progressFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: COLORS.accent, opacity: 0.35 },
  progressLabel: { fontSize: TEXT.label, fontWeight: '700', color: THEME.text, textAlign: 'center' },
  privateIcon: { position: 'absolute', top: 0, right: 4 },

  country: {
    width: '30%', minWidth: 96, alignItems: 'center', gap: 2,
    paddingVertical: 10, paddingHorizontal: 4,
    borderWidth: 2, borderRadius: RADIUS.control, backgroundColor: THEME.surface,
  },
  countryFlag: { fontSize: 28 },
  countryName: { fontSize: TEXT.label, fontWeight: '700', textAlign: 'center' },
  countryDate: { fontSize: TEXT.label, fontWeight: '600', letterSpacing: 0.8, opacity: 0.85 },
});

export default PassportScreen;
