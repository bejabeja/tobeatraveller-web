import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PLAN_COMPARISON } from '@tobeatraveller/shared';
import { shadow } from '../../utils/styles';

// One cell of the free/Premium comparison: included, not included, a free
// limit ("Up to 10") or unlimited.
const PlanValue = ({ value, t }) => {
  if (value === true) return <Ionicons name="checkmark" size={20} color="#16a34a" accessibilityLabel={t('subscription.compareIncluded')} />;
  if (value === false) return <Ionicons name="remove" size={20} color="#9ca3af" accessibilityLabel={t('subscription.compareNotIncluded')} />;
  return (
    <Text style={styles.cell}>
      {value === 'unlimited' ? t('subscription.compareUnlimited') : t('subscription.compareUpTo', { count: value })}
    </Text>
  );
};

const PlanComparison = ({ t }) => (
  <View style={styles.compare}>
    <View style={[styles.row, styles.header]}>
      <Text style={[styles.name, styles.headerText]}>{t('subscription.compareFeature')}</Text>
      <Text style={[styles.value, styles.headerText]}>{t('subscription.compareFree')}</Text>
      <Text style={[styles.value, styles.premium, styles.headerText, styles.premiumHeader]}>{t('subscription.comparePremium')}</Text>
    </View>
    {PLAN_COMPARISON.map(({ id, titleKey, descriptionKey, free }) => (
      <View key={id} style={styles.row}>
        <View style={styles.name}>
          <Text style={styles.title}>{t(titleKey)}</Text>
          <Text style={styles.desc}>{t(descriptionKey)}</Text>
        </View>
        <View style={styles.value}>
          <PlanValue value={free} t={t} />
        </View>
        <View style={[styles.value, styles.premium]}>
          <PlanValue value={typeof free === 'number' ? 'unlimited' : true} t={t} />
        </View>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  // Free against Premium: the Premium column tinted, as the highlighted plan.
  compare: { backgroundColor: '#fff', borderRadius: 14, overflow: 'hidden', ...shadow(2, 0.05, 6, 2) },
  row: {
    flexDirection: 'row', alignItems: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#e5e7eb',
  },
  header: { borderTopWidth: 0 },
  headerText: { fontSize: 11, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.4 },
  name: { flex: 1, paddingVertical: 12, paddingHorizontal: 12, gap: 2 },
  value: { width: 76, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, textAlign: 'center' },
  premium: { backgroundColor: '#FFF0E8' },
  premiumHeader: { color: '#B5501B' },
  title: { fontSize: 14, fontWeight: '700', color: '#111827' },
  desc: { fontSize: 12, color: '#6b7280', lineHeight: 16 },
  cell: { fontSize: 13, fontWeight: '600', color: '#111827', textAlign: 'center' },
});

export default PlanComparison;
