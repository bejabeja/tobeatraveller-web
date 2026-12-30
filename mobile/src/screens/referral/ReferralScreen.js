import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Image, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { getMyReferralInfo, getReferralBalance, selectAppConfigLoaded, selectBillingConfirmedOff } from '@tobeatraveller/shared';
import { WEB_URL } from '../../utils/config';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

const INVITE_STATUS_LABEL_KEYS = {
  rewarded: 'referral.inviteStatusRewarded',
  capped: 'referral.inviteStatusCapped',
  pending: 'referral.inviteStatusPending',
  waiting: 'referral.inviteStatusWaiting',
};

const MONTH_EARNED_STATUSES = ['rewarded', 'waiting'];

const COPIED_FEEDBACK_DURATION_MS = 2000;

const STEPS = [
  { key: 'howItWorksStep1', icon: 'link-outline' },
  { key: 'howItWorksStep2', icon: 'person-add-outline' },
  { key: 'howItWorksStep3', betaKey: 'betaHowItWorksStep3', icon: 'map-outline' },
];

const ReferralScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // The beta wording only once the API has said billing is off: after a failed answer, saying the
  // rewards wait for a launch that already happened would be false, the other wording is not.
  const betaWording = useSelector(selectBillingConfirmedOff);
  const appConfigLoaded = useSelector(selectAppConfigLoaded);
  const [info, setInfo] = useState(null);
  const balance = getReferralBalance(info, { betaWording });
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [copied, setCopied] = useState(false);
  const copiedTimeoutRef = useRef(null);

  useEffect(() => () => clearTimeout(copiedTimeoutRef.current), []);

  // Refetches on every focus (not just mount), same as SubscriptionScreen:
  // a reward can land while the user is elsewhere in the app, so the counts
  // here should be fresh whenever this screen is reopened.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setLoadFailed(false);
      getMyReferralInfo()
        .then((data) => { if (!cancelled) setInfo(data); })
        .catch(() => { if (!cancelled) setLoadFailed(true); })
        .finally(() => { if (!cancelled) setLoading(false); });
      return () => { cancelled = true; };
    }, [loadAttempt])
  );

  const retryLoad = () => {
    setLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const inviteLink = info?.referralCode ? `${WEB_URL}/register?ref=${encodeURIComponent(info.referralCode)}` : '';

  const handleCopy = async () => {
    if (!inviteLink) return;
    try {
      await Clipboard.setStringAsync(inviteLink);
      setCopied(true);
      clearTimeout(copiedTimeoutRef.current);
      copiedTimeoutRef.current = setTimeout(() => setCopied(false), COPIED_FEEDBACK_DURATION_MS);
    } catch {
      Alert.alert(t('itinerary.couldntCopyLink'));
    }
  };

  const handleShare = async () => {
    if (!inviteLink) return;
    try {
      await Share.share({ message: `${t(betaWording ? 'referral.betaShareText' : 'referral.shareText')} ${inviteLink}`, url: inviteLink });
    } catch {
      Alert.alert(t('itinerary.couldntShareLink'));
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
        <Text style={styles.headerTitle}>{t('referral.accountCardTitle')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* The reward leads: a month for each of you is what makes it worth sharing. */}
        <View style={styles.hero}>
          <Ionicons name="gift-outline" size={40} color="#fff" style={styles.heroIcon} />
          <Text style={styles.title}>{t('referral.title')}</Text>
          <Text style={styles.subtitle}>{t(betaWording ? 'referral.betaSubtitle' : 'referral.subtitle')}</Text>
          <View style={styles.rewards}>
            {[t('referral.rewardForYou'), t('referral.rewardForFriend')].map((forWhom) => (
              <View key={forWhom} style={styles.reward}>
                <Text style={styles.rewardAmount}>{t('referral.rewardAmount')}</Text>
                <Text style={styles.rewardFor}>{forWhom}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <TouchableOpacity style={styles.shareBtn} onPress={handleShare} disabled={loading || !appConfigLoaded || !inviteLink} accessibilityRole="button">
            <Ionicons name="share-social-outline" size={18} color="#fff" />
            <Text style={styles.shareBtnText}>{t('referral.shareButton')}</Text>
          </TouchableOpacity>

          {loadFailed && (
            <View style={styles.loadError} accessibilityRole="alert">
              <Text style={styles.loadErrorText}>{t('referral.loadErrorToast')}</Text>
              <TouchableOpacity onPress={retryLoad} accessibilityRole="button">
                <Text style={styles.loadErrorRetry}>{t('common.retry')}</Text>
              </TouchableOpacity>
            </View>
          )}
          <Text style={styles.linkLabel}>{t('referral.linkLabel')}</Text>
          <View style={styles.linkRow}>
            <Text style={styles.linkText} selectable numberOfLines={1}>
              {loading ? t('referral.loading') : inviteLink}
            </Text>
            <TouchableOpacity
              style={styles.copyBtn}
              onPress={handleCopy}
              disabled={loading || !inviteLink}
              accessibilityRole="button"
              accessibilityLabel={t('referral.copyButton')}
            >
              <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={copied ? COLORS.accent : THEME.paragraph} />
              <Text style={styles.copyBtnText}>{t('referral.copyButton')}</Text>
            </TouchableOpacity>
          </View>
          {/* Signing up in the app there's no link to follow: the code is typed in. */}
          {!!info?.referralCode && (
            <Text style={styles.codeHint}>
              {t('referral.appCodeHint')} <Text style={styles.codeHintCode}>{info.referralCode}</Text>
            </Text>
          )}
        </View>

        {/* Always, zero included: whoever comes back here wants to know how many months they have. */}
        {!loading && info && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('referral.progressTitle')}</Text>
            <View style={styles.stats}>
              {/* Before the first invite only the months: a second zero would only discourage. */}
              {balance.visible && (
                <View style={styles.stat}>
                  <Text style={styles.statNumber}>{info.invited}</Text>
                  <Text style={styles.statLabel}>{t('referral.statsInvited')}</Text>
                </View>
              )}
              <View style={styles.stat}>
                <Text style={styles.statNumber}>{balance.months}</Text>
                <Text style={styles.statLabel}>{t(balance.labelKey)}</Text>
              </View>
            </View>
            {balance.noteKey && <Text style={styles.limitNote}>{t(balance.noteKey)}</Text>}
            {!balance.visible && <Text style={styles.firstHint}>{t('referral.firstInviteHint')}</Text>}
            {info.invites?.map((invite) => {
              const monthEarned = MONTH_EARNED_STATUSES.includes(invite.status);
              return (
                <View key={invite.id} style={styles.invite}>
                  <Image
                    source={{ uri: invite.referredUser.avatarUrl }}
                    style={styles.inviteAvatar}
                    onError={() => {}}
                  />
                  <Text style={styles.inviteUsername} numberOfLines={1}>@{invite.referredUser.username}</Text>
                  <View style={[styles.inviteStatus, monthEarned && styles.inviteStatusRewarded]}>
                    <Text style={[styles.inviteStatusText, monthEarned && styles.inviteStatusTextRewarded]}>
                      {t(INVITE_STATUS_LABEL_KEYS[invite.status] ?? INVITE_STATUS_LABEL_KEYS.pending)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.how}>
          <Text style={styles.sectionTitle}>{t('referral.howItWorksTitle')}</Text>
          {STEPS.map(({ key, betaKey, icon }) => (
            <View key={key} style={styles.step}>
              <View style={styles.stepIcon}>
                <Ionicons name={icon} size={20} color={COLORS.accent} />
              </View>
              <Text style={styles.stepText}>{t(`referral.${betaWording ? betaKey ?? key : key}`)}</Text>
            </View>
          ))}
          {!!info?.monthlyRewardLimit && (
            <Text style={styles.limitNote}>{t('referral.monthlyLimitNote', { limit: info.monthlyRewardLimit })}</Text>
          )}
          {betaWording && <Text style={styles.limitNote}>{t('referral.betaNote')}</Text>}
        </View>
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

  hero: {
    alignItems: 'center', gap: 8, padding: 24, borderRadius: RADIUS.card, backgroundColor: COLORS.accent,
  },
  heroIcon: { marginBottom: 4 },
  title: { fontSize: TEXT.page, fontWeight: '700', color: '#fff', textAlign: 'center' },
  subtitle: { fontSize: TEXT.small, color: 'rgba(255,255,255,0.9)', textAlign: 'center', lineHeight: 20 },
  rewards: { flexDirection: 'row', gap: 10, marginTop: 8, alignSelf: 'stretch' },
  // A ticket: dashed edge, like something to tear off and hand over.
  reward: {
    flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 8,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.7)', borderRadius: RADIUS.control,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  rewardAmount: { fontSize: TEXT.body, fontWeight: '700', color: '#fff', textAlign: 'center' },
  rewardFor: { fontSize: TEXT.label, color: 'rgba(255,255,255,0.9)' },

  card: {
    gap: 10, backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 18,
  },
  sectionTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text },
  limitNote: { fontSize: TEXT.label, color: THEME.secondary, lineHeight: 17, marginTop: 4 },
  loadError: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  loadErrorText: { flex: 1, fontSize: TEXT.small, color: THEME.error },
  loadErrorRetry: { fontSize: TEXT.small, fontWeight: '700', color: COLORS.accent },

  shareBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE,
  },
  shareBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },
  linkLabel: { fontSize: TEXT.label, fontWeight: '600', color: THEME.secondary, marginTop: 4 },
  // One pill: the link and its copy button, not two boxes side by side.
  linkRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: THEME.surfaceMuted, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: THEME.line,
    paddingVertical: 4, paddingLeft: 14, paddingRight: 4,
  },
  linkText: { flex: 1, fontSize: TEXT.small, color: THEME.text },
  copyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 12, borderRadius: RADIUS.control, backgroundColor: THEME.surface,
  },
  copyBtnText: { fontSize: TEXT.small, fontWeight: '600', color: THEME.paragraph },
  codeHint: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 18 },
  codeHintCode: { fontWeight: '700', color: THEME.text },

  how: { gap: 10 },
  step: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: THEME.accentLight, borderRadius: RADIUS.card, padding: 14,
  },
  stepIcon: {
    width: 40, height: 40, borderRadius: 20, flexShrink: 0,
    backgroundColor: THEME.surface, alignItems: 'center', justifyContent: 'center',
  },
  stepText: { flex: 1, fontSize: TEXT.small, color: THEME.paragraph, lineHeight: 20 },

  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', gap: 2, backgroundColor: THEME.surfaceMuted, borderRadius: RADIUS.control, padding: 14 },
  statNumber: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  statLabel: { fontSize: TEXT.label, color: THEME.secondary, textAlign: 'center' },

  invite: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderTopWidth: 1, borderTopColor: THEME.line, paddingTop: 10,
  },
  inviteAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: THEME.line },
  inviteUsername: { flex: 1, fontSize: TEXT.small, fontWeight: '600', color: THEME.text },
  inviteStatus: { flexShrink: 1, maxWidth: '55%', paddingVertical: 4, paddingHorizontal: 10, borderRadius: RADIUS.control, backgroundColor: THEME.line },
  inviteStatusRewarded: { backgroundColor: THEME.accentLight },
  inviteStatusText: { fontSize: TEXT.label, fontWeight: '700', color: THEME.secondary },
  inviteStatusTextRewarded: { color: COLORS.accent },

  firstHint: {
    marginTop: 12, padding: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: COLORS.primary, borderRadius: RADIUS.control,
    fontSize: TEXT.small, fontWeight: '600', color: THEME.text, textAlign: 'center',
  },
});

export default ReferralScreen;
