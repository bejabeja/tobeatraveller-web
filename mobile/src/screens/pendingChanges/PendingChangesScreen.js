import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { discardChange, retryAllFailedChanges, retryChange, UNCONFIRMED_ERROR_CODE } from '../../offline/outbox';
import { CHANGE_STATUS } from '@tobeatraveller/shared';
import { useOutbox } from '../../offline/useOutbox';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

const PendingChangesScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { changes, failedCount, syncing } = useOutbox();

  const confirmDiscard = (change) => {
    Alert.alert(t('offline.discardConfirmTitle'), t('offline.discardConfirmDesc'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('offline.discard'), style: 'destructive', onPress: () => discardChange(change.id) },
    ]);
  };

  const renderChange = ({ item: change }) => {
    const failed = change.status === CHANGE_STATUS.FAILED;
    return (
      <View style={styles.change}>
        <View style={styles.changeTop}>
          <Text style={styles.changeMeta}>
            {t(`offline.collection.${change.collection}`)} · {t(`offline.kind.${change.kind}`)}
          </Text>
          <Text style={[styles.status, failed && styles.statusFailed]}>
            {failed ? t('offline.statusFailed') : t('offline.statusPending')}
          </Text>
        </View>
        {change.label ? <Text style={styles.changeLabel}>{change.label}</Text> : null}
        {failed && change.errorCode === UNCONFIRMED_ERROR_CODE
          ? <Text style={styles.error}>{t('offline.actionUnconfirmed')}</Text>
          : null}
        {failed && change.error ? <Text style={styles.error}>{change.error}</Text> : null}
        <View style={styles.actions}>
          {failed && (
            <TouchableOpacity style={styles.actionBtn} onPress={() => retryChange(change.id)}>
              <Ionicons name="refresh-outline" size={15} color={COLORS.accent} />
              <Text style={styles.retryText}>{t('offline.retry')}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.actionBtn} onPress={() => confirmDiscard(change)}>
            <Ionicons name="trash-outline" size={15} color={THEME.error} />
            <Text style={styles.discardText}>{t('offline.discard')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={t('common.back')}
          >
            <Ionicons name="chevron-back" size={24} color={THEME.text} />
          </TouchableOpacity>
          <Text style={styles.title}>{t('offline.screenTitle')}</Text>
          {failedCount > 1 && (
            <TouchableOpacity style={styles.retryAllBtn} onPress={retryAllFailedChanges} disabled={syncing}>
              <Text style={styles.retryAllText}>{t('offline.retryAll')}</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.desc}>{t('offline.screenDesc')}</Text>
      </View>

      <FlatList showsVerticalScrollIndicator={false}
        data={changes}
        keyExtractor={change => change.id}
        renderItem={renderChange}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        ListEmptyComponent={(
          <View style={styles.empty}>
            <Ionicons name="checkmark-circle-outline" size={40} color={COLORS.accent} />
            <Text style={styles.emptyText}>{t('offline.allSynced')}</Text>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },
  header: {
    backgroundColor: THEME.page,
    paddingBottom: 12,
  },
  titleRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6,
  },
  backBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  desc: { paddingHorizontal: 16, fontSize: TEXT.small, color: THEME.secondary },
  retryAllBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 14,
  },
  retryAllText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
  list: { padding: 16, gap: 10 },
  change: {
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 14,
  },
  changeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  changeMeta: { fontSize: TEXT.label, fontWeight: '700', color: THEME.secondary, flexShrink: 1 },
  status: { fontSize: TEXT.label, fontWeight: '700', color: THEME.warningText },
  statusFailed: { color: THEME.error },
  changeLabel: { fontSize: TEXT.body, fontWeight: '600', color: THEME.text, marginTop: 6 },
  error: { fontSize: TEXT.small, color: THEME.error, marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16, marginTop: 10 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  retryText: { color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small },
  discardText: { color: THEME.error, fontWeight: '700', fontSize: TEXT.small },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { fontSize: TEXT.body, color: THEME.paragraph, fontWeight: '600' },
});

export default PendingChangesScreen;
