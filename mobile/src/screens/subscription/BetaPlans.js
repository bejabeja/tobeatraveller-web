import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { APP_TOUR_FEATURES } from '@tobeatraveller/shared';
import { shadow } from '../../utils/styles';

// While billing is off everything is unlocked and only "free, all included" is
// said: no prices or limits, which confused whoever came from the campaign. The
// prices come back weeks before anything is charged. Nothing to buy.
const BetaPlans = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity
          style={styles.headerBack}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Text style={styles.headerBackText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('nav.subscriptionBeta')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Ionicons name="sparkles" size={40} color="#B5501B" style={styles.heroIcon} />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t('subscription.betaBadge')}</Text>
          </View>
          <Text style={styles.title}>{t('subscription.betaTitle')}</Text>
          <Text style={styles.subtitle}>{t('subscription.betaSubtitle')}</Text>
          <Text style={styles.founderPerk}>{t('subscription.betaFounderPerk')}</Text>
        </View>

        <Text style={styles.tourTitle}>{t('home.showcaseTitle')}</Text>
        {APP_TOUR_FEATURES.map(({ id, emoji, titleKey, descriptionKey }) => (
          <View key={id} style={styles.feature}>
            <Text style={styles.featureEmoji} accessibilityElementsHidden importantForAccessibility="no">{emoji}</Text>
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
  container: { flex: 1, backgroundColor: '#f8fafc' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
    ...shadow(2, 0.05, 6, 2),
  },
  headerBack: { padding: 8, marginRight: 4 },
  headerBackText: { fontSize: 20, color: '#374151' },
  headerTitle: {
    flex: 1, fontSize: 17, fontWeight: '700',
    color: '#111827', textAlign: 'center',
  },
  headerSpacer: { width: 44 },

  scroll: { padding: 16, gap: 14 },

  hero: { alignItems: 'center', paddingTop: 12, paddingBottom: 8 },
  heroIcon: { marginBottom: 12 },
  badge: { backgroundColor: '#FFF0E8', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 12, marginBottom: 10 },
  badgeText: { fontSize: 12, fontWeight: '700', color: '#B5501B', textTransform: 'uppercase', letterSpacing: 0.5 },
  title: { fontSize: 24, fontWeight: '800', color: '#111827', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center', lineHeight: 20, paddingHorizontal: 8 },
  founderPerk: { fontSize: 14, fontWeight: '600', color: '#B5501B', textAlign: 'center', lineHeight: 20, paddingHorizontal: 8, marginTop: 10 },

  tourTitle: { fontSize: 17, fontWeight: '700', color: '#111827', textAlign: 'center', marginTop: 8 },
  feature: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e5e7eb', padding: 14,
  },
  featureEmoji: { fontSize: 24 },
  featureText: { flex: 1 },
  featureTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 2 },
  featureDesc: { fontSize: 13, color: '#6b7280', lineHeight: 18 },
});

export default BetaPlans;
