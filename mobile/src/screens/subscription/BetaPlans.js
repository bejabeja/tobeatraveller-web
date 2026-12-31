import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { APP_TOUR_FEATURES, selectIsAuthenticated } from '@tobeatraveller/shared';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { FEATURE_ICONS } from '../../utils/contentIcons';

// While billing is off everything is unlocked and only "free, all included" is
// said: no prices or limits, which confused whoever came from the campaign. The
// prices come back weeks before anything is charged. Nothing to buy.
const BetaPlans = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useSelector(selectIsAuthenticated);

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
        <Text style={styles.headerTitle}>{t('nav.subscriptionBeta')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Ionicons name="sparkles" size={40} color={COLORS.accent} style={styles.heroIcon} />
          <Text style={styles.title}>{t('subscription.betaTitle')}</Text>
          <Text style={styles.subtitle}>{t('subscription.betaSubtitle')}</Text>
          <Text style={styles.founderPerk}>{t('subscription.betaFounderPerk')}</Text>
          {!isAuthenticated && (
            <TouchableOpacity style={styles.joinBtn} onPress={() => navigation.navigate('Register')} accessibilityRole="button">
              <Text style={styles.joinBtnText}>{t('nav.joinFree')}</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.tourTitle}>{t('home.showcaseTitle')}</Text>
        {APP_TOUR_FEATURES.map(({ id, titleKey, descriptionKey }) => (
          <View key={id} style={styles.feature}>
            <MaterialCommunityIcons name={FEATURE_ICONS[id]} size={24} color={COLORS.accent} />
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>{t(titleKey)}</Text>
              <Text style={styles.featureDesc}>{t(descriptionKey)}</Text>
            </View>
          </View>
        ))}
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

  hero: { alignItems: 'center', paddingTop: 12, paddingBottom: 8 },
  heroIcon: { marginBottom: 12 },
  title: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 20, paddingHorizontal: 8 },
  founderPerk: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent, textAlign: 'center', lineHeight: 20, paddingHorizontal: 8, marginTop: 10 },
  joinBtn: {
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 24, marginTop: 20,
    borderRadius: RADIUS.control, backgroundColor: COLORS.primary,
  },
  joinBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },

  tourTitle: { fontSize: TEXT.card, fontWeight: '700', color: THEME.text, textAlign: 'center', marginTop: 8 },
  feature: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 16,
  },
  featureText: { flex: 1 },
  featureTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text, marginBottom: 2 },
  featureDesc: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 18 },
});

export default BetaPlans;
