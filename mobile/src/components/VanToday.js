import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatAmount } from '@tobeatraveller/shared';
import { useVanToday } from '../hooks/useVanToday';
import { PAGE_GUTTER, RADIUS, TEXT, THEME } from '../utils/styles';
import AppButton from './AppButton';
import MaintenanceDueNotice from './MaintenanceDueNotice';
import ToolShortcuts from './ToolShortcuts';

const LOADING_TEXT = '…';

const VanToday = ({ navigation, userId }) => {
  const { t, i18n } = useTranslation();
  const { loading, summary } = useVanToday(userId);
  const { monthTotals, shoppingCount } = summary;

  const monthText = loading && monthTotals === null
    ? LOADING_TEXT
    : monthTotals === null
    ? t('vanToday.unavailable')
    : monthTotals.length === 0
    ? t('vanToday.monthNothing')
    : monthTotals.map(({ currency, total }) => formatAmount(total, currency, i18n.resolvedLanguage)).join(' · ');

  const shoppingText = loading && shoppingCount === null
    ? LOADING_TEXT
    : shoppingCount === null
    ? t('vanToday.unavailable')
    : shoppingCount === 0
    ? t('vanToday.shoppingNothing')
    : t('vanToday.shoppingCount', { count: shoppingCount });

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">{t('vanToday.title')}</Text>
        <AppButton kind="outline" icon="add" label={t('vanToday.addExpense')} onPress={() => navigation.navigate('VanLogEntryForm')} />
      </View>

      <View style={styles.cards}>
        <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('VanLog')} accessibilityRole="button">
          <Text style={styles.cardLabel}>{t('vanToday.monthTitle')}</Text>
          <Text style={styles.cardValue}>{monthText}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('Supplies')} accessibilityRole="button">
          <Text style={styles.cardLabel}>{t('vanToday.shoppingTitle')}</Text>
          <Text style={styles.cardValue}>{shoppingText}</Text>
        </TouchableOpacity>
      </View>

      <MaintenanceDueNotice navigation={navigation} userId={userId} />

      <ToolShortcuts navigation={navigation} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginHorizontal: PAGE_GUTTER, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontSize: TEXT.section, fontWeight: '700', color: THEME.text },
  cards: { flexDirection: 'row', gap: 12 },
  card: { flex: 1, padding: 16, gap: 4, borderRadius: RADIUS.card, backgroundColor: THEME.surface },
  cardLabel: { fontSize: TEXT.small, color: THEME.secondary },
  cardValue: { fontSize: TEXT.section, lineHeight: 26, fontWeight: '700', color: THEME.text },
});

export default VanToday;
