import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { formatDate, placeName } from '@tobeatraveller/shared';
import AppButton from './AppButton';
import { PAGE_GUTTER, RADIUS, TEXT, THEME } from '../utils/styles';

// Shown instead of a form that would start empty over a trip left unfinished:
// the person decides before anything is saved.
export const ItineraryDraftPrompt = ({ draft, onContinue, onDiscard }) => {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const name = draft.values.title || placeName(draft.values.destination);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.card}>
        <Ionicons name="document-text-outline" size={36} color={THEME.paragraph} />
        <Text style={styles.title}>{t('createItinerary.draftTitle')}</Text>
        <Text style={styles.desc}>
          {t('createItinerary.draftDesc', { title: name, date: formatDate(draft.savedAt, i18n.resolvedLanguage, { dateStyle: 'medium' }) })}
        </Text>
        <Text style={styles.note}>{t('createItinerary.draftNote')}</Text>
        <AppButton style={styles.button} label={t('createItinerary.draftContinue')} onPress={onContinue} />
        <AppButton style={styles.button} kind="ghost" label={t('createItinerary.draftDiscard')} onPress={onDiscard} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.page, justifyContent: 'center', padding: PAGE_GUTTER },
  card: { padding: 24, gap: 8, alignItems: 'center', borderRadius: RADIUS.card, backgroundColor: THEME.surface },
  title: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text, textAlign: 'center' },
  desc: { fontSize: TEXT.body, color: THEME.paragraph, textAlign: 'center', lineHeight: 23 },
  note: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 21, marginBottom: 8 },
  button: { alignSelf: 'stretch' },
});
