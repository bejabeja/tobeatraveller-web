import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Linking, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  contactSchema,
  translateValidationMessage,
  selectMe,
  selectAuthUser,
  sendContact,
  CONTACT_NAME_MAX_LENGTH,
  CONTACT_SUBJECT_MAX_LENGTH,
  CONTACT_MESSAGE_MAX_LENGTH,
  CONTACT_REASONS,
} from '@tobeatraveller/shared';
import { CHIP, CHIP_ON, CHIP_TEXT, CHIP_TEXT_ON, COLORS, FIELD_BOX, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';

const CONTACT_EMAIL = 'tobeatravellercompany@gmail.com';
const RATE_LIMITED_STATUS = 429;

const REASON_LABEL_KEYS = {
  payment: 'contact.reasonPayment',
  account: 'contact.reasonAccount',
  bug: 'contact.reasonBug',
  idea: 'contact.reasonIdea',
  feedback: 'contact.reasonFeedback',
  other: 'contact.reasonOther',
};

const ContactScreen = ({ navigation }) => {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;

  const [fields, setFields] = useState({
    name: me?.name || me?.username || '',
    email: me?.email || '',
    reason: '',
    subject: '',
    message: '',
  });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState({});
  useDiscardGuard(navigation, !sent && Boolean(fields.subject.trim() || fields.message.trim()));

  // Tracks whether name/email still hold an autofilled value the user hasn't touched,
  // so a fuller profile that resolves after this screen mounted (e.g. app launch fetch
  // still in flight) can still fill them in instead of leaving them blank forever.
  const autofilledRef = useRef({ name: true, email: true });

  useEffect(() => {
    if (!me) return;
    setFields((prev) => ({
      ...prev,
      name: autofilledRef.current.name ? (me.name || me.username || prev.name) : prev.name,
      email: autofilledRef.current.email ? (me.email || prev.email) : prev.email,
    }));
  }, [me]);

  const set = (key, value) => {
    if (key === 'name' || key === 'email') autofilledRef.current[key] = false;
    setFields(f => ({ ...f, [key]: value }));
    setErrors(e => ({ ...e, [key]: null }));
  };

  const validate = () => {
    const result = contactSchema.safeParse(fields);
    if (result.success) {
      setErrors({});
      return true;
    }
    const e = {};
    for (const issue of result.error.issues) {
      e[issue.path[0]] = translateValidationMessage(t, issue.message);
    }
    setErrors(e);
    return false;
  };

  const handleSend = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await sendContact({ ...fields, language: i18n.resolvedLanguage });
      setSent(true);
    } catch (error) {
      Alert.alert(
        t('errors.somethingWrong'),
        error.status === RATE_LIMITED_STATUS ? `${t('contact.rateLimited')} ${CONTACT_EMAIL}.` : t('errors.couldNotSend'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('contact.emailUsDirectly'), onPress: () => Linking.openURL(`mailto:${CONTACT_EMAIL}`) },
        ]
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.back}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('contact.headerTitle')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {sent ? (
          <View style={styles.successBox}>
            <Ionicons name="mail-outline" size={40} color={COLORS.accent} />
            <Text style={styles.successTitle}>{t('contact.sent')}</Text>
            <Text style={styles.successSub}>
              {t('contact.sentDesc')}
            </Text>
            <TouchableOpacity style={styles.btn} onPress={() => navigation.goBack()}>
              <Text style={styles.btnText}>{t('contact.back')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.subtitle}>
              {t('contact.subtitle')}
            </Text>

            <View style={styles.card}>
              <View style={styles.field}>
                <Text style={styles.label}>{t('contact.reason')}</Text>
                <View style={styles.chips} accessibilityRole="radiogroup">
                  {CONTACT_REASONS.map(reason => {
                    const selected = fields.reason === reason;
                    return (
                      <TouchableOpacity
                        key={reason}
                        style={[styles.chip, selected && styles.chipSelected]}
                        onPress={() => set('reason', reason)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{t(REASON_LABEL_KEYS[reason])}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {errors.reason ? <Text style={styles.errorText}>{errors.reason}</Text> : null}
              </View>

              <Field label={t('contact.yourName')} error={errors.name}>
                <TextInput
                  style={[styles.input, errors.name && styles.inputError]}
                  value={fields.name}
                  onChangeText={v => set('name', v)}
                  accessibilityLabel={t('contact.yourName')}
                  placeholder={t('contact.namePlaceholder')}
                  placeholderTextColor={THEME.secondary}
                  autoComplete="name"
                  maxLength={CONTACT_NAME_MAX_LENGTH}
                />
              </Field>

              <Field label={t('contact.yourEmail')} error={errors.email}>
                <TextInput
                  style={[styles.input, errors.email && styles.inputError]}
                  value={fields.email}
                  onChangeText={v => set('email', v)}
                  accessibilityLabel={t('contact.yourEmail')}
                  placeholder={t('contact.emailPlaceholder')}
                  placeholderTextColor={THEME.secondary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </Field>

              <Field label={t('contact.subject')} error={errors.subject}>
                <TextInput
                  style={[styles.input, errors.subject && styles.inputError]}
                  value={fields.subject}
                  onChangeText={v => set('subject', v)}
                  accessibilityLabel={t('contact.subject')}
                  placeholder={t('contact.subjectPlaceholder')}
                  placeholderTextColor={THEME.secondary}
                  maxLength={CONTACT_SUBJECT_MAX_LENGTH}
                />
              </Field>

              <Field label={t('contact.message')} error={errors.message}>
                <TextInput
                  style={[styles.input, styles.textarea, errors.message && styles.inputError]}
                  value={fields.message}
                  onChangeText={v => set('message', v)}
                  accessibilityLabel={t('contact.message')}
                  placeholder={t('contact.messagePlaceholder')}
                  placeholderTextColor={THEME.secondary}
                  multiline
                  maxLength={CONTACT_MESSAGE_MAX_LENGTH}
                  textAlignVertical="top"
                />
                <Text style={styles.counter}>{fields.message.length} / {CONTACT_MESSAGE_MAX_LENGTH}</Text>
              </Field>
            </View>

            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              onPress={handleSend}
              disabled={loading}
            >
              <Text style={styles.btnText}>{loading ? t('contact.sending') : t('contact.send')}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)} style={styles.direct}>
              <Text style={styles.directText}>
                {t('contact.orEmail')} <Text style={styles.directLink}>{CONTACT_EMAIL}</Text>
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </View>
  );
};

const Field = ({ label, error, children }) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    {children}
    {error ? <Text style={styles.errorText}>{error}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.page },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: THEME.page,
  },
  back: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },

  scroll: { padding: 16, gap: 14 },
  subtitle: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 20, marginBottom: 4 },

  card: {
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 16,
  },

  field: { marginBottom: 14 },
  label: { fontSize: TEXT.small, fontWeight: '600', color: THEME.paragraph, marginBottom: 5 },
  input: FIELD_BOX,
  textarea: { minHeight: 120, paddingVertical: 13 },
  inputError: { borderColor: THEME.error },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: CHIP,
  chipSelected: CHIP_ON,
  chipText: CHIP_TEXT,
  chipTextSelected: CHIP_TEXT_ON,
  counter: { fontSize: TEXT.label, color: THEME.secondary, textAlign: 'right', marginTop: 4 },
  direct: { alignItems: 'center', paddingVertical: 8 },
  directText: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center' },
  directLink: { color: COLORS.accent, fontWeight: '600' },
  errorText: { fontSize: TEXT.label, color: THEME.error, marginTop: 4 },

  btn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 32, alignItems: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },

  successBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  successTitle: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text, marginBottom: 8 },
  successSub: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', lineHeight: 21, marginBottom: 28 },
});

export default ContactScreen;
