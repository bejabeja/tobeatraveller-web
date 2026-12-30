import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';

// Shown instead of a feature's normal empty state when the list failed to
// load, so a 403 (premium required) doesn't look like "you have no entries".
const FeatureLoadState = ({ status, onRetry }) => {
  const { t } = useTranslation();
  const navigation = useNavigation();

  if (status === 'premium') {
    return (
      <View style={styles.container}>
        <Ionicons name="lock-closed-outline" size={40} color={COLORS.accent} />
        <Text style={styles.title}>{t('premium.requiredTitle')}</Text>
        <Text style={styles.desc}>{t('premium.requiredDesc')}</Text>
        <TouchableOpacity style={styles.cta} onPress={() => navigation.navigate('Subscription')}>
          <Text style={styles.ctaText}>{t('premium.requiredCta')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Ionicons name="alert-circle-outline" size={40} color={THEME.secondary} />
      <Text style={styles.title}>{t('premium.loadErrorDesc')}</Text>
      {onRetry && (
        <TouchableOpacity style={styles.retryBox} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.retry}>{t('common.retry')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingTop: 56, paddingHorizontal: 32 },
  title: { fontSize: TEXT.body, color: THEME.paragraph, fontWeight: '600', textAlign: 'center', marginTop: 12 },
  desc: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', marginTop: 4 },
  retry: { fontSize: TEXT.small, color: COLORS.accent, fontWeight: '600' },
  retryBox: { minHeight: TOUCH_SIZE, justifyContent: 'center' },
  cta: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 24, marginTop: 16,
  },
  ctaText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
});

export default FeatureLoadState;
