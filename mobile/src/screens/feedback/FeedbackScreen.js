import { useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  FEEDBACK_KINDS, FEEDBACK_MESSAGE_MAX_LENGTH, feedbackMessageError, sendFeedback, userFacingError,
} from '@tobeatraveller/shared';
import { COLORS, shadow } from '../../utils/styles';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';

// The screen a stack route shows, down through the navigators nested in it (the tabs).
const focusedScreenName = (route) => {
  let current = route;
  while (current?.state?.routes) current = current.state.routes[current.state.index ?? 0];
  return current?.name;
};

// "Help us improve": what fails, what they would like or what they do not like, straight to the
// team's panel, with the screen the person came from to make sense of it.
const FeedbackScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const leaveWithoutAsking = useDiscardGuard(navigation, Boolean(message.trim()));

  const messageError = feedbackMessageError(message);
  const canSend = Boolean(kind) && !messageError && !sending;

  const send = async () => {
    const { routes, index } = navigation.getState();
    setSending(true);
    try {
      await sendFeedback({ kind, message, page: focusedScreenName(routes[index - 1]) });
      Alert.alert(t('feedback.title'), t('feedback.sent'));
      leaveWithoutAsking();
      navigation.goBack();
    } catch (error) {
      Alert.alert(t('errors.somethingWrong'), userFacingError(t, error, t('feedback.sendError')));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.back}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} accessibilityRole="header">{t('feedback.title')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.intro}>{t('feedback.intro')}</Text>

          <View style={styles.card}>
            <Text style={styles.label}>{t('feedback.kindLabel')}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {Object.values(FEEDBACK_KINDS).map((value) => {
                const selected = kind === value;
                return (
                  <TouchableOpacity
                    key={value}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setKind(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{t(`feedback.kind.${value}`)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, styles.messageLabel]}>{t('feedback.messageLabel')}</Text>
            <TextInput
              style={styles.input}
              value={message}
              onChangeText={setMessage}
              maxLength={FEEDBACK_MESSAGE_MAX_LENGTH}
              placeholder={t('feedback.messagePlaceholder')}
              placeholderTextColor="#6b7280"
              multiline
              accessibilityLabel={t('feedback.messageLabel')}
            />
            {!!message && !!messageError && <Text style={styles.hint} accessibilityRole="alert">{t(messageError)}</Text>}
          </View>

          <Text style={styles.note}>{t('feedback.whatWeKeep')}</Text>

          <TouchableOpacity
            style={[styles.submit, !canSend && styles.submitDisabled]}
            onPress={send}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={t('feedback.submit')}
          >
            {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>{t('feedback.submit')}</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
    ...shadow(2, 0.05, 6, 2),
  },
  back: { width: 40, padding: 4 },
  backText: { fontSize: 20, color: '#374151' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: '#111827' },
  headerSpacer: { width: 40 },
  scroll: { padding: 16, gap: 14 },
  intro: { fontSize: 14, color: '#6b7280', lineHeight: 20 },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16,
    ...shadow(2, 0.06, 8, 2),
  },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8 },
  messageLabel: { marginTop: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1.5, borderColor: '#dde3ec', borderRadius: 999,
    backgroundColor: '#f7f9fc', paddingVertical: 8, paddingHorizontal: 14,
  },
  chipSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  chipTextSelected: { color: '#fff' },
  input: {
    minHeight: 120, borderWidth: 1.5, borderColor: '#dde3ec', borderRadius: 10,
    backgroundColor: '#f7f9fc', paddingVertical: 11, paddingHorizontal: 13,
    fontSize: 15, color: '#111827', textAlignVertical: 'top',
  },
  hint: { fontSize: 12, color: '#6b7280', marginTop: 6 },
  note: { fontSize: 12, color: '#6b7280', lineHeight: 18 },
  submit: {
    backgroundColor: COLORS.primary, borderRadius: 999,
    paddingVertical: 15, alignItems: 'center',
    ...shadow(4, 0.2, 10, 4),
  },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});

export default FeedbackScreen;
