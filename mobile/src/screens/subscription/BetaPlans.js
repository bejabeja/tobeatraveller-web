import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { PLAN_PRICE_PREVIEW, PLANS_LAUNCH_YEAR } from '@tobeatraveller/shared';
import { shadow } from '../../utils/styles';
import PlanComparison from './PlanComparison';

// While billing is off everything is unlocked: the plans are shown as a
// preview, with their prices and the year they come, and nothing to buy.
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
        </View>

        <Text style={styles.compareTitle}>{t('subscription.betaPricesTitle')}</Text>
        <Text style={styles.compareSubtitle}>{t('subscription.betaPricesSubtitle')}</Text>
        {PLAN_PRICE_PREVIEW.map((plan) => (
          <View key={plan.id} style={[styles.priceCard, plan.highlighted && styles.priceCardHighlighted]}>
            <View style={styles.comingBadge}>
              <Text style={styles.comingBadgeText}>{plan.badgeKey ? t(plan.badgeKey) : t('subscription.betaComingIn', { year: PLANS_LAUNCH_YEAR })}</Text>
            </View>
            <Text style={styles.planName}>{t(plan.nameKey)}</Text>
            <Text style={styles.price}>
              <Text style={styles.priceAmount}>{t(plan.priceKey)}</Text>
              <Text style={styles.pricePeriod}> {t(plan.periodKey)}</Text>
            </Text>
            {plan.noteKey && <Text style={styles.perMonth}>{t(plan.noteKey)}</Text>}
          </View>
        ))}

        <Text style={styles.compareTitle}>{t('subscription.betaCompareTitle')}</Text>
        <Text style={styles.compareSubtitle}>{t('subscription.betaCompareSubtitle')}</Text>
        <PlanComparison t={t} />

        <Text style={styles.keepNote}>{t('subscription.betaKeepNote')}</Text>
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

  priceCard: {
    alignItems: 'center', backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1, borderColor: '#e5e7eb', paddingVertical: 18, paddingHorizontal: 16,
  },
  // The founder price is the one to point at: the brand's orange around it, like the web's filled card.
  priceCardHighlighted: { borderWidth: 2, borderColor: '#B5501B' },
  comingBadge: { backgroundColor: '#FFF0E8', borderRadius: 999, paddingVertical: 3, paddingHorizontal: 10, marginBottom: 8 },
  comingBadgeText: { fontSize: 11, fontWeight: '700', color: '#B5501B', textTransform: 'uppercase', letterSpacing: 0.4 },
  planName: { fontSize: 13, fontWeight: '700', color: '#B5501B', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  price: { textAlign: 'center' },
  priceAmount: { fontSize: 30, fontWeight: '800', color: '#111827' },
  pricePeriod: { fontSize: 14, color: '#6b7280' },
  perMonth: { fontSize: 13, fontWeight: '600', color: '#B5501B', marginTop: 4 },

  compareTitle: { fontSize: 15, fontWeight: '700', color: '#111827', textAlign: 'center', marginTop: 12 },
  compareSubtitle: { fontSize: 13, color: '#6b7280', textAlign: 'center', marginTop: -8, lineHeight: 18 },
  keepNote: { fontSize: 12, color: '#6b7280', textAlign: 'center', lineHeight: 17, paddingHorizontal: 8 },
});

export default BetaPlans;
