import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PLAN_COMPARISON } from '@tobeatraveller/shared';
import { COLORS, RADIUS, TEXT, THEME } from '../../utils/styles';

// One cell of the free/Premium comparison: included, not included, a free
// limit ("Up to 10") or unlimited.
const PlanValue = ({ value, t }) => {
  if (value === true) return <Ionicons name="checkmark" size={20} color={COLORS.accent} accessibilityLabel={t('subscription.compareIncluded')} />;
  if (value === false) return <Ionicons name="remove" size={20} color={THEME.secondary} accessibilityLabel={t('subscription.compareNotIncluded')} />;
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
  compare: { backgroundColor: THEME.surface, borderRadius: RADIUS.card, overflow: 'hidden' },
  row: {
    flexDirection: 'row', alignItems: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: THEME.line,
  },
  header: { borderTopWidth: 0 },
  headerText: { fontSize: TEXT.label, fontWeight: '700', color: THEME.secondary, textTransform: 'uppercase', letterSpacing: 0.4 },
  name: { flex: 1, paddingVertical: 12, paddingHorizontal: 12, gap: 2 },
  value: { width: 76, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, textAlign: 'center' },
  premium: { backgroundColor: THEME.accentLight },
  premiumHeader: { color: COLORS.accent },
  title: { fontSize: TEXT.small, fontWeight: '700', color: THEME.text },
  desc: { fontSize: TEXT.label, color: THEME.secondary, lineHeight: 16 },
  cell: { fontSize: TEXT.small, fontWeight: '600', color: THEME.text, textAlign: 'center' },
});

export default PlanComparison;
