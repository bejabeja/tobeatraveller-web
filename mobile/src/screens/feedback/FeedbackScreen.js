import { Ionicons } from '@expo/vector-icons';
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
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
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
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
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
              placeholderTextColor={THEME.secondary}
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
  root: { flex: 1, backgroundColor: THEME.page },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: THEME.page,
  },
  back: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  headerSpacer: { width: 40 },
  scroll: { padding: 16, gap: 14 },
  intro: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 20 },
  card: {
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 16,
  },
  label: { fontSize: TEXT.small, fontWeight: '600', color: THEME.paragraph, marginBottom: 8 },
  messageLabel: { marginTop: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: CHIP,
  chipSelected: CHIP_ON,
  chipText: CHIP_TEXT,
  chipTextSelected: CHIP_TEXT_ON,
  input: {
    minHeight: 120, borderWidth: 1.5, borderColor: THEME.control, borderRadius: RADIUS.control,
    backgroundColor: THEME.surface, paddingVertical: 11, paddingHorizontal: 13,
    fontSize: TEXT.body, color: THEME.text, textAlignVertical: 'top',
  },
  hint: { fontSize: TEXT.label, color: THEME.secondary, marginTop: 6 },
  note: { fontSize: TEXT.label, color: THEME.secondary, lineHeight: 18 },
  submit: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
  },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: TEXT.body },
});

export default FeedbackScreen;
