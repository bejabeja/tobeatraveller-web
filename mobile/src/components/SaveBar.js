import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import AppButton from './AppButton';
import { PAGE_GUTTER, THEME } from '../utils/styles';

// The one button of a form, always in sight under it.
const SaveBar = ({ onSave, saving = false, disabled = false }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
      <AppButton label={saving ? t('common.saving') : t('common.save')} onPress={onSave} disabled={saving || disabled} />
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { paddingTop: 12, paddingHorizontal: PAGE_GUTTER, borderTopWidth: 1, borderTopColor: THEME.line, backgroundColor: THEME.surface },
});

export default SaveBar;
