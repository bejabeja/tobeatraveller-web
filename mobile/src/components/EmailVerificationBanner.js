import { useEffect, useState } from 'react';
import { Alert, AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { resendVerificationEmail, selectMe, setUserInfo } from '@tobeatraveller/shared';
import AppButton from './AppButton';
import { COLORS, PAGE_GUTTER, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';

const TOO_MANY_REQUESTS_STATUS = 429;

// Only for someone whose email is known not to be confirmed: while the profile
// has not arrived the state is unknown, and a notice that blinks away is worse
// than none.
export const EmailVerificationBanner = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const me = useSelector(selectMe);
  const [status, setStatus] = useState('idle');
  const unconfirmed = me?.emailVerified === false;

  // The link opens in the browser: coming back to the app is when it may be confirmed.
  useEffect(() => {
    if (!unconfirmed) return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') dispatch(setUserInfo(me.id));
    });
    return () => subscription.remove();
  }, [unconfirmed, me?.id, dispatch]);

  if (!unconfirmed) return null;

  const handleSend = async () => {
    setStatus('sending');
    try {
      await resendVerificationEmail();
      setStatus('sent');
    } catch (error) {
      setStatus('idle');
      Alert.alert(
        t('errors.somethingWrong'),
        t(error.status === TOO_MANY_REQUESTS_STATUS ? 'emailVerification.tooMany' : 'emailVerification.sendFailed'),
      );
    }
  };

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={styles.message}>
        <Text style={styles.text}>{t('emailVerification.bannerText', { email: me.email })}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Settings')} accessibilityRole="link" style={styles.change}>
          <Text style={styles.changeLink}>{t('emailVerification.changeLink')}</Text>
        </TouchableOpacity>
      </View>
      {status === 'sent' ? (
        <Text style={styles.sent}>{t('emailVerification.bannerSent')}</Text>
      ) : (
        <AppButton
          kind="outline"
          label={t(status === 'sending' ? 'emailVerification.bannerSending' : 'emailVerification.bannerSend')}
          onPress={handleSend}
          disabled={status === 'sending'}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: PAGE_GUTTER, padding: 14,
    borderRadius: RADIUS.control, backgroundColor: THEME.warningLight,
  },
  message: { flex: 1 },
  text: { fontSize: TEXT.small, lineHeight: 20, color: THEME.warningText },
  sent: { fontSize: TEXT.small, fontWeight: '600', color: THEME.warningText },
  change: { minHeight: TOUCH_SIZE, justifyContent: 'center' },
  changeLink: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
});
