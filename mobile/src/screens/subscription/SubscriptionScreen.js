import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  createCheckoutSession, createPortalSession, getMySubscription, PREMIUM_WELCOME_FEATURES, resumeSubscription, SUBSCRIPTION_FAQ,
  selectAppConfigLoaded, selectAuthUser, selectBillingEnabled, selectIsAuthenticated, selectMe, setUserInfo, formatDate, getPremiumView, ANALYTICS_EVENTS, userFacingError,
} from '@tobeatraveller/shared';
import { trackEvent } from '../../utils/analytics';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { SkeletonBox } from '../../components/Skeleton';
import BetaPlans from './BetaPlans';
import PlanComparison from './PlanComparison';
import { FEATURE_ICONS } from '../../utils/contentIcons';

// Premium is granted by the webhook, which can land a while after the customer
// is back from the browser: the screen asks again a few times, and gives up
// waiting for it a little after the last try.
const REFRESH_RETRY_DELAYS_MS = [2000, 4000, 8000];
const ACTIVATION_GIVE_UP_MS = 12000;

const WELCOME_SCREENS = {
  aiItineraries: 'CreateItinerary',
  packingChecklist: 'PackingChecklist',
  vanLog: 'VanLog',
};

const PLANS = [
  {
    id: 'monthly',
    nameKey: 'subscription.monthlyPlanName',
    priceKey: 'subscription.monthlyPriceAmount',
    periodKey: 'subscription.monthlyPricePeriod',
  },
  {
    id: 'annual',
    nameKey: 'subscription.annualPlanName',
    priceKey: 'subscription.annualPriceAmount',
    periodKey: 'subscription.annualPricePeriod',
    perMonthKey: 'subscription.annualPerMonth',
    badgeKey: 'subscription.annualBadge',
    highlighted: true,
  },
];

// Right after paying is when they pay the most attention: point to what
// changed for them instead of just confirming, with the tools whose free limit
// they just lost and the feature that most justifies the plan.
const PremiumWelcome = ({ t, onOpen }) => (
  <View style={styles.welcome}>
    <Text style={styles.welcomeTitle}>{t('subscription.welcomeTitle')}</Text>
    <Text style={styles.welcomeSubtitle}>{t('subscription.welcomeSubtitle')}</Text>
    {PREMIUM_WELCOME_FEATURES.map(({ id, titleKey, descriptionKey }) => (
      <TouchableOpacity key={id} style={styles.welcomeItem} accessibilityRole="button" onPress={() => onOpen(id)}>
        <MaterialCommunityIcons name={FEATURE_ICONS[id]} size={24} color={COLORS.accent} />
        <View style={styles.welcomeText}>
          <Text style={styles.welcomeItemTitle}>{t(titleKey)}</Text>
          <Text style={styles.welcomeItemDesc}>{t(descriptionKey)}</Text>
        </View>
      </TouchableOpacity>
    ))}
  </View>
);

const FaqItem = ({ questionKey, answerKey, t }) => {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.faqItem}>
      <TouchableOpacity
        style={styles.faqQuestionRow}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
      >
        <Text style={styles.faqQuestion}>{t(questionKey)}</Text>
        <Ionicons name={open ? 'remove' : 'add'} size={20} color={COLORS.accent} />
      </TouchableOpacity>
      {open && <Text style={styles.faqAnswer}>{t(answerKey)}</Text>}
    </View>
  );
};

const PurchaseScreen = ({ navigation }) => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const user = meDetail ?? authUser;
  const isPremium = !!user?.isPremium;
  const [loadingPlanId, setLoadingPlanId] = useState(null);
  const [loadingPortal, setLoadingPortal] = useState(false);
  const [subscription, setSubscription] = useState(null);
  // "loading" until the subscription is known, so a paying customer is not
  // shown a state that flips a moment later; "failed" when it could not be read.
  const [subscriptionState, setSubscriptionState] = useState('loading');
  const [activating, setActivating] = useState(false);
  const [activationStalled, setActivationStalled] = useState(false);
  const [justActivated, setJustActivated] = useState(false);
  const awaitingCheckoutRef = useRef(false);
  const refreshTimersRef = useRef([]);
  const [resuming, setResuming] = useState(false);
  const view = getPremiumView({
    isPremium, activating, activationStalled, subscription, subscriptionState, premiumUntil: user?.premiumUntil,
  });
  const showsPremiumState = view.kind !== 'plans';

  const loadSubscription = () => {
    setSubscriptionState((state) => (state === 'loaded' ? state : 'loading'));
    getMySubscription()
      .then((result) => {
        setSubscription(result);
        setSubscriptionState('loaded');
      })
      .catch(() => setSubscriptionState('failed'));
  };

  useEffect(() => {
    if (isPremium) return;
    setSubscription(null);
    setSubscriptionState('loading');
  }, [isPremium]);

  useEffect(() => () => refreshTimersRef.current.forEach(clearTimeout), []);

  // Checkout opens in the system browser (no in-app deep link back, see
  // mobile/AGENTS.md: no Apple/Google Play accounts to register one), so the
  // only way to pick up a completed subscription is to re-fetch `me` when the
  // user comes back to the app, and again for a few seconds while the webhook
  // that grants Premium catches up. The subscription row is fetched alongside
  // it so the screen can tell a trial, a pending cancellation or Premium that
  // came as a gift apart from a normal active subscription (`isPremium` alone
  // can't).
  useFocusEffect(
    useCallback(() => {
      if (user?.id) dispatch(setUserInfo(user.id));
      if (isPremium) loadSubscription();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id, isPremium])
  );

  const viewedRef = useRef(false);
  // Once, and only when the state is settled: not while the subscription is
  // loading, or before the profile is known (a Premium user would count as
  // seeing the plans).
  useEffect(() => {
    const profileKnown = !isAuthenticated || !!user;
    if (viewedRef.current || !profileKnown || view.kind === 'loading') return;
    viewedRef.current = true;
    trackEvent(ANALYTICS_EVENTS.SUBSCRIPTION_PAGE_VIEWED, { view: view.kind });
  }, [view.kind, isAuthenticated, user]);

  useEffect(() => {
    if (!isPremium || !(activating || activationStalled)) return;
    trackEvent(ANALYTICS_EVENTS.CHECKOUT_COMPLETED);
    refreshTimersRef.current.forEach(clearTimeout);
    setJustActivated(true);
    setActivating(false);
    setActivationStalled(false);
  }, [isPremium, activating, activationStalled]);

  const waitForActivation = useCallback(() => {
    const refreshMe = () => dispatch(setUserInfo(user.id));
    setActivationStalled(false);
    setActivating(true);
    refreshMe();
    REFRESH_RETRY_DELAYS_MS.forEach((delay) => refreshTimersRef.current.push(setTimeout(refreshMe, delay)));
    refreshTimersRef.current.push(setTimeout(() => {
      trackEvent(ANALYTICS_EVENTS.ACTIVATION_DELAYED);
      setActivating(false);
      setActivationStalled(true);
    }, ACTIVATION_GIVE_UP_MS));
  }, [user?.id, dispatch]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' || !user?.id) return;
      // The billing portal opens in the browser too: what was changed there
      // (a cancellation, a new card) is only known by reading it again.
      if (isPremium) loadSubscription();
      if (!awaitingCheckoutRef.current) {
        dispatch(setUserInfo(user.id));
        return;
      }
      awaitingCheckoutRef.current = false;
      waitForActivation();
    });
    return () => listener.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isPremium, dispatch, waitForActivation]);

  const handleSubscribeClick = async (planId, { startTrial = true } = {}) => {
    setLoadingPlanId(planId);
    try {
      const { url, kind } = await createCheckoutSession(planId, { startTrial });
      const isBillingPortal = kind === 'billing_portal';
      if (isBillingPortal) {
        trackEvent(ANALYTICS_EVENTS.SUBSCRIPTION_PORTAL_OPENED, { view: view.kind });
      } else {
        trackEvent(ANALYTICS_EVENTS.CHECKOUT_STARTED, { plan: planId, trial: startTrial && !!user?.isTrialEligible });
      }
      await Linking.openURL(url);
      awaitingCheckoutRef.current = !isBillingPortal;
    } catch (error) {
      Alert.alert(userFacingError(t, error, t('subscription.checkoutErrorToast')));
    } finally {
      setLoadingPlanId(null);
    }
  };

  const handleResumeClick = async () => {
    setResuming(true);
    try {
      const updated = await resumeSubscription();
      setSubscription(updated);
      trackEvent(ANALYTICS_EVENTS.SUBSCRIPTION_RESUMED, { view: view.kind });
    } catch (error) {
      Alert.alert(userFacingError(t, error, t('subscription.resumeErrorToast')));
    } finally {
      setResuming(false);
    }
  };

  const handleManageSubscriptionClick = async () => {
    setLoadingPortal(true);
    try {
      const { url } = await createPortalSession();
      trackEvent(ANALYTICS_EVENTS.SUBSCRIPTION_PORTAL_OPENED, { view: view.kind });
      await Linking.openURL(url);
    } catch (error) {
      Alert.alert(userFacingError(t, error, t('subscription.portalErrorToast')));
    } finally {
      setLoadingPortal(false);
    }
  };

  // The annual plan is the recommended/highlighted one (see PLANS below), so
  // the hero's single "free trial" CTA defaults to it instead of making the
  // user scroll down and pick before they can even start.
  const handleTrialClick = () => {
    if (isAuthenticated) {
      handleSubscribeClick('annual');
    } else {
      navigation.navigate('Register');
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity
          style={styles.headerBack}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('nav.subscription')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {showsPremiumState ? (
          <View style={styles.accountHeader}>
            <Ionicons name="sparkles" size={26} color={COLORS.accent} />
            <Text style={styles.accountTitle}>{t('subscription.yourPremiumTitle')}</Text>
          </View>
        ) : (
          <View style={styles.hero}>
            <Ionicons name="sparkles" size={40} color={COLORS.accent} style={styles.heroIcon} />
            <Text style={styles.title}>{t('subscription.title')}</Text>
            <Text style={styles.subtitle}>{t('subscription.subtitle')}</Text>

            <TouchableOpacity style={styles.trialBtn} onPress={handleTrialClick}>
              <Text style={styles.trialBtnText}>
                {t(isAuthenticated && !user?.isTrialEligible ? 'subscription.ctaSubscribe' : 'subscription.ctaFreeTrial')}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {justActivated && showsPremiumState && (
          <PremiumWelcome t={t} onOpen={(featureId) => navigation.navigate(WELCOME_SCREENS[featureId])} />
        )}

        {view.kind === 'activating' ? (
          <View style={styles.activating} accessibilityRole="alert">
            <Ionicons name="hourglass-outline" size={36} color={COLORS.accent} style={styles.cardIcon} />
            <Text style={styles.cardTitle}>{t('subscription.activatingTitle')}</Text>
            <Text style={styles.cardDesc}>{t('subscription.activatingDesc')}</Text>
          </View>
        ) : view.kind === 'activationDelayed' ? (
          <View style={styles.activating}>
            <Ionicons name="hourglass-outline" size={36} color={COLORS.accent} style={styles.cardIcon} />
            <Text style={styles.cardTitle}>{t('subscription.activationDelayedTitle')}</Text>
            <Text style={styles.cardDesc}>{t('subscription.activationDelayedDesc')}</Text>
            <TouchableOpacity style={[styles.manageBtn, styles.activationDelayedCta]} onPress={waitForActivation}>
              <Text style={styles.manageBtnText}>{t('subscription.activationDelayedCta')}</Text>
            </TouchableOpacity>
            {/* Checkout opens in the browser and the screen cannot tell a closed
                window from a payment that is late, so there is a way out. */}
            <TouchableOpacity onPress={() => setActivationStalled(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.activationDelayedBack}>{t('subscription.activationDelayedBack')}</Text>
            </TouchableOpacity>
          </View>
        ) : view.kind === 'loading' ? (
          <SkeletonBox style={styles.stateSkeleton} />
        ) : view.kind === 'trialCanceled' ? (
          <View style={styles.winBack}>
            <Ionicons name="hourglass-outline" size={36} color={COLORS.accent} style={styles.winBackIcon} />
            <Text style={styles.winBackTitle}>{t('subscription.trialCanceledTitle')}</Text>
            <Text style={styles.winBackDesc}>
              {t('subscription.trialCanceledDesc', { date: formatDate(view.date, i18n.language) })}
            </Text>
            <Text style={styles.winBackReminder}>{t('subscription.trialCanceledReminder')}</Text>

            <TouchableOpacity
              style={styles.winBackCta}
              disabled={resuming}
              onPress={handleResumeClick}
            >
              <Text style={styles.winBackCtaText}>
                {resuming ? t('subscription.ctaLoading') : t('subscription.ctaResumeTrial')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : view.kind === 'paymentFailed' ? (
          <View style={styles.paymentFailed}>
            <Ionicons name="alert-circle-outline" size={36} color={THEME.error} style={styles.paymentFailedIcon} />
            <Text style={styles.paymentFailedTitle}>{t('subscription.paymentFailedTitle')}</Text>
            <Text style={styles.paymentFailedDesc}>{t('subscription.paymentFailedDesc')}</Text>

            <TouchableOpacity
              style={styles.manageBtn}
              disabled={loadingPortal}
              onPress={handleManageSubscriptionClick}
            >
              <Text style={styles.manageBtnText}>
                {loadingPortal ? t('subscription.ctaLoading') : t('subscription.manageLink')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : view.kind === 'canceled' ? (
          // Not the green "you're set" card: it is ending, and the way back is the point.
          <View style={styles.canceled}>
            <Ionicons name="hourglass-outline" size={36} color={THEME.secondary} style={styles.cardIcon} />
            <Text style={styles.cardTitle}>{t('subscription.canceledTitle')}</Text>
            <Text style={styles.cardDesc}>{t('subscription.canceledDesc', { date: formatDate(view.date, i18n.language) })}</Text>
            <View style={styles.alreadyPremiumActions}>
              <TouchableOpacity style={styles.resumeBtn} disabled={resuming} onPress={handleResumeClick}>
                <Text style={styles.resumeBtnText}>
                  {resuming ? t('subscription.ctaLoading') : t('subscription.ctaResume')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.manageBtn} disabled={loadingPortal} onPress={handleManageSubscriptionClick}>
                <Text style={styles.manageBtnText}>
                  {loadingPortal ? t('subscription.ctaLoading') : t('subscription.manageLink')}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.manageHint}>{t('subscription.manageHint')}</Text>
          </View>
        ) : showsPremiumState ? (
          // Active, in a trial, unknown, or Premium that came without a
          // subscription (a gift, a referral reward), which has no billing to
          // manage: the portal would fail.
          <View style={styles.alreadyPremium}>
            <Ionicons name="checkmark-circle" size={36} color={COLORS.accent} style={styles.alreadyPremiumIcon} />
            <Text style={styles.alreadyPremiumTitle}>{t(view.indefinite ? 'subscription.guestTitle' : 'subscription.alreadyPremiumTitle')}</Text>
            <Text style={styles.alreadyPremiumDesc}>
              {view.kind === 'trial'
                ? t('subscription.trialActiveDesc', { date: formatDate(view.date, i18n.language) })
                : view.kind === 'active'
                  ? t('subscription.renewsOn', { date: formatDate(view.date, i18n.language) })
                  : view.kind === 'granted'
                    ? (view.indefinite ? t('subscription.guestDesc') : t('subscription.premiumUntilDesc', { date: formatDate(view.date, i18n.language) }))
                    : t('subscription.alreadyPremiumDesc')}
            </Text>

            {view.kind === 'granted' ? (
              <Text style={styles.manageHint}>{t(view.indefinite ? 'subscription.guestNote' : 'subscription.noPaidSubscriptionNote')}</Text>
            ) : (
              <>
                <View style={styles.alreadyPremiumActions}>
                  <TouchableOpacity style={styles.manageBtn} disabled={loadingPortal} onPress={handleManageSubscriptionClick}>
                    <Text style={styles.manageBtnText}>
                      {loadingPortal ? t('subscription.ctaLoading') : t('subscription.manageLink')}
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.manageHint}>{t('subscription.manageHint')}</Text>
              </>
            )}
          </View>
        ) : (
          <>
            <View style={styles.plans}>
              {PLANS.map((plan) => (
                <View
                  key={plan.id}
                  style={[styles.plan, plan.highlighted && styles.planHighlighted]}
                >
                  {plan.badgeKey && (
                    <View style={styles.planBadge}>
                      <Text style={styles.planBadgeText}>{t(plan.badgeKey)}</Text>
                    </View>
                  )}
                  <Text style={styles.planName}>{t(plan.nameKey)}</Text>
                  <View style={styles.planPriceRow}>
                    <Text style={styles.planPrice}>{t(plan.priceKey)}</Text>
                    <Text style={styles.planPeriod}>{t(plan.periodKey)}</Text>
                  </View>
                  {plan.perMonthKey && <Text style={styles.planPerMonth}>{t(plan.perMonthKey)}</Text>}

                  {isAuthenticated ? (
                    <>
                      <TouchableOpacity
                        style={styles.planCta}
                        disabled={loadingPlanId !== null}
                        onPress={() => handleSubscribeClick(plan.id)}
                      >
                        <Text style={styles.planCtaText}>
                          {loadingPlanId === plan.id
                            ? t('subscription.ctaLoading')
                            // A first subscription starts with the free trial on either plan.
                            : t(user?.isTrialEligible ? 'subscription.ctaStartTrial' : 'subscription.ctaSubscribe')}
                        </Text>
                      </TouchableOpacity>
                      {/* Whoever already knows they want Premium should not be
                          pushed into a trial that ends on the free plan. */}
                      {user?.isTrialEligible && (
                        <TouchableOpacity
                          disabled={loadingPlanId !== null}
                          onPress={() => handleSubscribeClick(plan.id, { startTrial: false })}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Text style={styles.payNow}>{t('subscription.ctaSubscribeNow')}</Text>
                        </TouchableOpacity>
                      )}
                    </>
                  ) : (
                    <TouchableOpacity style={styles.planCta} onPress={() => navigation.navigate('Register')}>
                      <Text style={styles.planCtaText}>{t('subscription.ctaCreateAccount')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>

            {(!isAuthenticated || user?.isTrialEligible) && (
              <Text style={styles.trialNote}>{t('subscription.trialNoCard')}</Text>
            )}
            <Text style={styles.disclaimer}>{t('subscription.disclaimer')}</Text>

            <Text style={styles.featuresTitle}>{t('subscription.compareTitle')}</Text>
            <Text style={styles.compareSubtitle}>{t('subscription.compareSubtitle')}</Text>
            <PlanComparison t={t} />

            <Text style={styles.featuresTitle}>{t('subscription.faqTitle')}</Text>
            {SUBSCRIPTION_FAQ.map(({ id, questionKey, answerKey }) => (
              <FaqItem key={id} questionKey={questionKey} answerKey={answerKey} t={t} />
            ))}
          </>
        )}

        <TouchableOpacity style={styles.helpRow} onPress={() => navigation.navigate('Contact')}>
          <Text style={styles.helpText}>
            {t('subscription.helpText')} <Text style={styles.helpLink}>{t('subscription.helpLink')}</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: THEME.page,
  },
  headerBack: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    flex: 1, fontSize: TEXT.page, fontWeight: '700',
    color: THEME.text,
  },
  headerSpacer: { width: 44 },

  scroll: { padding: 16, gap: 14 },

  accountHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 12, paddingBottom: 4 },
  accountTitle: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text },

  // Shared by the cards that are not the green one, the orange one or the red one.
  cardIcon: { marginBottom: 8 },
  cardTitle: { fontSize: TEXT.card, fontWeight: '700', color: THEME.text, marginBottom: 6, textAlign: 'center' },
  cardDesc: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 19 },
  manageHint: { fontSize: TEXT.label, color: THEME.secondary, textAlign: 'center', lineHeight: 17, marginTop: 12, paddingHorizontal: 8 },
  canceled: {
    alignItems: 'center', backgroundColor: THEME.surfaceMuted,
    borderWidth: 1, borderColor: THEME.line,
    borderRadius: RADIUS.card, padding: 28, marginTop: 8,
  },
  activating: {
    alignItems: 'center', backgroundColor: THEME.accentLight,
    borderRadius: RADIUS.card, padding: 28, marginTop: 8,
  },
  activationDelayedCta: { marginTop: 16 },
  activationDelayedBack: { fontSize: TEXT.small, color: THEME.secondary, textDecorationLine: 'underline', marginTop: 14 },
  // Same height as the cards it stands in for, so nothing jumps when it loads.
  stateSkeleton: { height: 200, borderRadius: RADIUS.card, marginTop: 8 },

  hero: { alignItems: 'center', paddingTop: 12, paddingBottom: 8 },
  heroIcon: { marginBottom: 12 },
  title: {
    fontSize: TEXT.page, fontWeight: '700', color: THEME.text,
    textAlign: 'center', marginBottom: 8,
  },
  subtitle: {
    fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center',
    lineHeight: 20, paddingHorizontal: 8,
  },
  trialBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 24,
    marginTop: 20,
  },
  trialBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },

  alreadyPremium: {
    alignItems: 'center', backgroundColor: THEME.accentLight,
    borderRadius: RADIUS.card, padding: 28, marginTop: 8,
  },
  alreadyPremiumIcon: { marginBottom: 8 },
  alreadyPremiumTitle: { fontSize: TEXT.card, fontWeight: '700', color: THEME.text, marginBottom: 6 },
  alreadyPremiumDesc: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 19 },
  alreadyPremiumActions: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
    gap: 10, marginTop: 16,
  },
  manageBtn: {
    borderRadius: RADIUS.control, borderWidth: 1.5, borderColor: THEME.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 22,
  },
  manageBtnText: { color: THEME.text, fontWeight: '600', fontSize: TEXT.small },
  resumeBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 22,
  },
  resumeBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },

  // Warmer/on-brand treatment (not the alreadyPremium green above) on
  // purpose: this is a retention moment, not a confirmation - the trial was
  // canceled but nothing has been charged yet, so the CTA is the whole point.
  winBack: {
    alignItems: 'center', backgroundColor: THEME.accentLight,
    borderWidth: 1.5, borderColor: COLORS.accent,
    borderRadius: RADIUS.card, padding: 28, marginTop: 8,
  },
  winBackIcon: { marginBottom: 8 },
  winBackTitle: { fontSize: TEXT.subsection, fontWeight: '700', color: THEME.text, marginBottom: 8, textAlign: 'center' },
  winBackDesc: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 19 },
  winBackReminder: { fontSize: TEXT.small, color: THEME.text, fontWeight: '600', textAlign: 'center', lineHeight: 19, marginTop: 10 },
  winBackCta: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 28, marginTop: 20,
  },
  winBackCtaText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },

  // A warning, distinct from the green "you're set" and orange "come back"
  // treatments above: the user's card actually failed.
  paymentFailed: {
    alignItems: 'center', backgroundColor: THEME.errorLight,
    borderWidth: 1.5, borderColor: THEME.error,
    borderRadius: RADIUS.card, padding: 28, marginTop: 8,
  },
  paymentFailedIcon: { marginBottom: 8 },
  paymentFailedTitle: { fontSize: TEXT.card, fontWeight: '700', color: THEME.text, marginBottom: 6, textAlign: 'center' },
  paymentFailedDesc: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 19 },

  featuresTitle: {
    fontSize: TEXT.body, fontWeight: '700', color: THEME.text,
    textAlign: 'center', marginTop: 12,
  },
  compareSubtitle: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', marginTop: 4, marginBottom: 10, lineHeight: 18 },

  plans: { gap: 12, marginTop: 16 },
  plan: {
    position: 'relative', backgroundColor: THEME.surface,
    borderWidth: 1, borderColor: THEME.line, borderRadius: RADIUS.card,
    padding: 20, alignItems: 'center',
  },
  planHighlighted: {
    borderWidth: 2, borderColor: COLORS.accent,
  },
  planBadge: {
    position: 'absolute', top: -11,
    backgroundColor: COLORS.accent, borderRadius: RADIUS.pill,
    paddingVertical: 4, paddingHorizontal: 12,
  },
  planBadgeText: {
    color: '#fff', fontSize: TEXT.label, fontWeight: '700',
    textTransform: 'uppercase', letterSpacing: 0.4,
  },
  planName: {
    fontSize: TEXT.label, fontWeight: '700', color: COLORS.accent,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6,
  },
  planPriceRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 14 },
  planPrice: { fontSize: 30, fontWeight: '700', color: THEME.text },
  planPeriod: { fontSize: TEXT.small, color: THEME.secondary, marginLeft: 6 },
  payNow: { fontSize: TEXT.small, color: THEME.secondary, textDecorationLine: 'underline', textAlign: 'center', marginTop: 12 },
  planPerMonth: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent, marginTop: -10, marginBottom: 14 },

  welcome: { marginTop: 8, marginBottom: 16 },
  welcomeTitle: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text, textAlign: 'center' },
  welcomeSubtitle: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', marginTop: 4, marginBottom: 14 },
  welcomeItem: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: THEME.surface, borderWidth: 1, borderColor: THEME.line,
    borderRadius: RADIUS.control, padding: 14, marginBottom: 10,
  },
  welcomeText: { flex: 1 },
  welcomeItemTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text },
  welcomeItemDesc: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 18, marginTop: 2 },

  faqItem: { borderBottomWidth: 1, borderBottomColor: THEME.line },
  faqQuestionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 12, paddingVertical: 14,
  },
  faqQuestion: { flex: 1, fontSize: TEXT.body, fontWeight: '600', color: THEME.text },
  helpRow: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16 },
  helpText: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center' },
  helpLink: { color: COLORS.accent, fontWeight: '600' },
  faqAnswer: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 20, paddingBottom: 16 },
  planCta: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 28, width: '100%', alignItems: 'center',
  },
  planCtaText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },

  trialNote: {
    fontSize: TEXT.small, fontWeight: '600', color: THEME.secondary, textAlign: 'center', marginTop: 10,
  },
  disclaimer: {
    fontSize: TEXT.label, color: THEME.secondary, textAlign: 'center',
    marginTop: 6, lineHeight: 17,
  },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

// Decided here, above the purchase screen's hooks, so they never run conditionally. Until the API
// has said whether billing is on, neither is shown: the beta notice would be wrong once it is.
// While billing is off everyone gets the beta, with nothing to manage: managing a subscription
// opened a portal that failed.
const SubscriptionScreen = ({ navigation }) => {
  const billingEnabled = useSelector(selectBillingEnabled);
  const appConfigLoaded = useSelector(selectAppConfigLoaded);

  if (!appConfigLoaded) {
    return <View style={styles.waiting}><ActivityIndicator color={COLORS.accent} /></View>;
  }
  return billingEnabled
    ? <PurchaseScreen navigation={navigation} />
    : <BetaPlans navigation={navigation} />;
};

export default SubscriptionScreen;
