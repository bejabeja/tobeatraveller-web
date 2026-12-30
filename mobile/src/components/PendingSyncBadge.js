import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { RADIUS, TEXT, THEME } from '../utils/styles';

export const PendingSyncBadge = ({ item }) => {
  const { t } = useTranslation();
  if (!item?._pending) return null;

  const failed = item._syncFailed;
  return (
    <View style={[styles.badge, failed && styles.badgeFailed]}>
      <Ionicons name={failed ? 'alert-circle-outline' : 'cloud-upload-outline'} size={12} color={failed ? THEME.error : THEME.warningText} />
      <Text style={[styles.text, failed && styles.textFailed]}>
        {failed ? t('offline.notSynced') : t('offline.pendingSync')}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.warningLight,
  },
  badgeFailed: { backgroundColor: THEME.errorLight },
  text: { fontSize: TEXT.label, fontWeight: '600', color: THEME.warningText },
  textFailed: { color: THEME.error },
});
