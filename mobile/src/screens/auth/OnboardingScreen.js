import { useEffect, useState } from 'react';
import {
  Image, ImageBackground,
  ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { showAlert } from '../../utils/alert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { followUser, getSuggestedUsers, selectAuthUser, setUserInfo, unfollowUser, ANALYTICS_EVENTS, placeName } from '@tobeatraveller/shared';
import { trackEvent } from '../../utils/analytics';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const STEPS = { START: 'start', FOLLOW: 'follow' };

// What the day on the road starts with, and where each first step leads in the app.
const START_ACTIONS = {
  startExpense: { icon: 'book-open-outline', screen: 'VanLog' },
  startSupplies: { icon: 'cart-outline', screen: 'Supplies' },
  startChecklist: { icon: 'format-list-checks', screen: 'PackingChecklist' },
};

const OnboardingScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const authUser = useSelector(selectAuthUser);
  const [step, setStep] = useState(STEPS.START);
  const [users, setUsers] = useState([]);
  const [following, setFollowing] = useState(new Set());
  const [loading, setLoading] = useState(true);

  const count = following.size;

  // Whoever they followed shows from here on.
  const refreshUser = () => {
    if (authUser?.id) dispatch(setUserInfo(authUser.id));
  };

  const handleFinish = () => {
    refreshUser();
    navigation.replace('Tabs');
  };

  // Onboarding done, straight on to the chosen first step.
  const startWith = (screen) => {
    handleFinish();
    navigation.navigate(screen);
  };

  // After the first steps: someone to follow if there is anyone, the app if not.
  const leaveStart = () => (users.length > 0 ? setStep(STEPS.FOLLOW) : handleFinish());

  useEffect(() => {
    // A failed request is no suggestions, not a screen loading forever.
    getSuggestedUsers()
      .then(data => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  const toggleFollow = async (userId) => {
    const isFollowing = following.has(userId);
    setFollowing(prev => {
      const next = new Set(prev);
      isFollowing ? next.delete(userId) : next.add(userId);
      return next;
    });
    try {
      if (isFollowing) {
        await unfollowUser(userId);
      } else {
        await followUser(userId);
        trackEvent(ANALYTICS_EVENTS.USER_FOLLOWED);
      }
    } catch {
      setFollowing(prev => {
        const next = new Set(prev);
        isFollowing ? next.add(userId) : next.delete(userId);
        return next;
      });
      showAlert(t('errors.somethingWrong'), t('followers.couldNotUpdate'));
    }
  };

  // Only how many they follow, with no target: three dots to fill read as three people they had to follow.
  const progressLabel = count === 0
    ? t('onboarding.followPrompt')
    : t('onboarding.followedCount', { count });

  const subtitle = step === STEPS.START ? t('onboarding.subtitleStart') : t('onboarding.subtitle');

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Hero */}
      <View style={styles.hero}>
        <Text style={styles.title}>{t('onboarding.welcomeTitle')}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      {/* Scrollable content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}
        showsVerticalScrollIndicator={false}
      >
        {step === STEPS.START && (
          <View style={styles.start}>
            <Text style={styles.startTitle} accessibilityRole="header">{t('onboarding.startTitle')}</Text>
            {Object.entries(START_ACTIONS).map(([key, { icon, screen }]) => {
              return (
                <TouchableOpacity key={key} style={styles.startAction} onPress={() => {
                    trackEvent(ANALYTICS_EVENTS.ONBOARDING_START_STEP_CLICKED, { step: key });
                    startWith(screen);
                  }} accessibilityRole="button">
                  <MaterialCommunityIcons name={icon} size={26} color={COLORS.accent} />
                  <View style={styles.startText}>
                    <Text style={styles.startActionTitle}>{t(`onboarding.${key}`)}</Text>
                    <Text style={styles.startActionHint}>{t(`onboarding.${key}Hint`)}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {step === STEPS.FOLLOW && (
          <>
            <View style={styles.progress}>
              <Text style={styles.progressLabel}>{progressLabel}</Text>
            </View>
            <View style={styles.grid}>
              {users.map(user => (
                <UserCard
                  key={user.id}
                  user={user}
                  isFollowing={following.has(user.id)}
                  onToggle={() => toggleFollow(user.id)}
                  t={t}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* Fixed footer */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        {step === STEPS.FOLLOW ? (
          <TouchableOpacity style={styles.ctaBtn} onPress={handleFinish} activeOpacity={0.85}>
            <Text style={styles.ctaBtnText}>{t('onboarding.continue')}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={leaveStart}
            disabled={loading}
            activeOpacity={0.7}
          >
            <Text style={[styles.skip, loading && styles.skipDisabled]}>{t('onboarding.skip')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const UserCard = ({ user, isFollowing, onToggle, t }) => {
  const [avatarError, setAvatarError] = useState(false);
  const photo = user.lastItinerary?.photoUrl;
  const destination = placeName(user.lastItinerary?.location) || user.lastItinerary?.title;
  const initial = user.username?.charAt(0).toUpperCase() || '?';

  return (
    <View style={[styles.card, isFollowing && styles.cardFollowing]}>
      {/* Photo header */}
      {photo ? (
        <ImageBackground source={{ uri: photo }} style={styles.cardPhoto} resizeMode="cover">
          <View style={styles.cardOverlay} />
          <AvatarBadge user={user} avatarError={avatarError} setAvatarError={setAvatarError} initial={initial} />
        </ImageBackground>
      ) : (
        <View style={[styles.cardPhoto, styles.cardNoPhoto]}>
          <AvatarBadge user={user} avatarError={avatarError} setAvatarError={setAvatarError} initial={initial} />
        </View>
      )}

      {/* Body */}
      <View style={styles.cardBody}>
        <Text style={styles.username} numberOfLines={1}>@{user.username}</Text>
        {!!destination && (
          <Text style={styles.destination} numberOfLines={1}>{destination}</Text>
        )}
        <Text style={styles.trips}>{t('community.trips', { count: user.totalItineraries ?? 0 })}</Text>
        <TouchableOpacity
          style={[styles.followBtn, isFollowing && styles.followBtnActive]}
          onPress={onToggle}
          activeOpacity={0.8}
        >
          <Text style={[styles.followBtnText, isFollowing && styles.followBtnTextActive]}>
            {isFollowing ? t('onboarding.following') : t('onboarding.follow')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const AvatarBadge = ({ user, avatarError, setAvatarError, initial }) => (
  <View style={styles.avatarWrap}>
    {user.avatarUrl && !avatarError ? (
      <Image
        source={{ uri: user.avatarUrl }}
        style={styles.avatar}
        resizeMode="cover"
        onError={() => setAvatarError(true)}
      />
    ) : (
      <View style={styles.avatarFallback}>
        <Text style={styles.avatarInitial}>{initial}</Text>
      </View>
    )}
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.page },

  hero: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 36,
    alignItems: 'center',
  },
  title: {
    fontSize: TEXT.page, fontWeight: '700', color: '#fff',
    letterSpacing: -0.4, textAlign: 'center', marginBottom: 6,
  },
  subtitle: {
    fontSize: TEXT.small, color: 'rgba(255,255,255,0.85)',
    textAlign: 'center', lineHeight: 20, maxWidth: 280,
  },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 20 },

  progress: { alignItems: 'center', gap: 8, marginBottom: 20 },
  progressLabel: { fontSize: TEXT.small, color: THEME.secondary, fontWeight: '500' },


  start: { gap: 10, paddingTop: 8 },
  startTitle: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text, marginBottom: 2 },
  startAction: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 16,
  },
  startText: { flex: 1, gap: 2 },
  startActionTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text },
  startActionHint: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 18 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },

  card: {
    width: '47.5%',
    borderRadius: RADIUS.card,
    overflow: 'hidden',
    backgroundColor: THEME.surface,
  },
  cardFollowing: {
    borderWidth: 1.5, borderColor: COLORS.accent,
  },

  cardPhoto: {
    height: 90,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  cardNoPhoto: { backgroundColor: COLORS.accent },
  cardOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },

  avatarWrap: {
    position: 'absolute',
    bottom: -22,
    alignSelf: 'center',
    borderRadius: 26,
    borderWidth: 3,
    borderColor: THEME.surface,
  },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarFallback: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center',
  },
  avatarInitial: { color: '#fff', fontSize: TEXT.subsection, fontWeight: '700' },

  cardBody: {
    paddingTop: 28, paddingBottom: 12, paddingHorizontal: 10,
    alignItems: 'center', gap: 3,
  },
  username: { fontSize: TEXT.small, fontWeight: '700', color: THEME.text, maxWidth: '100%' },
  destination: { fontSize: TEXT.label, color: THEME.secondary, maxWidth: '100%' },
  trips: { fontSize: TEXT.label, color: THEME.secondary },

  followBtn: {
    marginTop: 6,
    width: '100%',
    minHeight: TOUCH_SIZE, justifyContent: 'center',
    borderRadius: RADIUS.control,
    borderWidth: 1.5, borderColor: COLORS.accent,
    alignItems: 'center',
  },
  followBtnActive: { backgroundColor: COLORS.accent },
  followBtnText: { fontSize: TEXT.label, fontWeight: '600', color: COLORS.accent },
  followBtnTextActive: { color: '#fff' },

  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: THEME.surface,
    borderTopWidth: 1, borderTopColor: THEME.line,
    paddingHorizontal: 24, paddingTop: 14,
    alignItems: 'center', gap: 8,
  },
  ctaBtn: {
    width: '100%', backgroundColor: COLORS.primary,
    borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
  },
  ctaBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },
  skip: { fontSize: TEXT.body, fontWeight: '600', color: COLORS.accent, paddingVertical: 12, paddingHorizontal: 24 },
  skipDisabled: { opacity: 0.5 },
});

export default OnboardingScreen;
