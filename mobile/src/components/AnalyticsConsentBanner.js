import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAnalyticsConsent } from '../hooks/useAnalyticsConsent';
import { COLORS, RADIUS, shadow, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';

// Asked once, like the web's cookie banner: nothing is measured until the
// person says yes, and they can change it later in Settings.
const AnalyticsConsentBanner = ({ onLearnMore }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { consent, answer } = useAnalyticsConsent();

  if (consent !== null) return null;

  return (
    <View style={[styles.banner, { paddingBottom: insets.bottom + 16 }]} accessibilityRole="alert">
      <Text style={styles.text}>
        {t('analyticsConsent.description')}{' '}
        <Text style={styles.link} onPress={onLearnMore} accessibilityRole="link">{t('cookieConsent.learnMore')}</Text>
      </Text>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.decline} onPress={() => answer(false)} accessibilityRole="button">
          <Text style={styles.declineText}>{t('cookieConsent.decline')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.accept} onPress={() => answer(true)} accessibilityRole="button">
          <Text style={styles.acceptText}>{t('cookieConsent.accept')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    paddingTop: 16, paddingHorizontal: 16, backgroundColor: THEME.surface,
    borderTopLeftRadius: RADIUS.card, borderTopRightRadius: RADIUS.card, ...shadow(-2, 0.12, 12, 8),
  },
  text: { fontSize: TEXT.small, lineHeight: 19, color: THEME.paragraph },
  link: { color: COLORS.accent, fontWeight: '600', textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  decline: {
    flex: 1, minHeight: TOUCH_SIZE, justifyContent: 'center', borderRadius: RADIUS.control, alignItems: 'center',
    borderWidth: 1.5, borderColor: COLORS.accent,
  },
  declineText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
  accept: { flex: 1, minHeight: TOUCH_SIZE, justifyContent: 'center', borderRadius: RADIUS.control, alignItems: 'center', backgroundColor: COLORS.accent },
  acceptText: { fontSize: TEXT.small, fontWeight: '600', color: '#fff' },
});

export default AnalyticsConsentBanner;
