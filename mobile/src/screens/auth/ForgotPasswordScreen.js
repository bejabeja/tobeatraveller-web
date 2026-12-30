import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { forgotPassword, userFacingError } from '@tobeatraveller/shared';
import { RichText } from '../../components/RichText';
import { COLORS, FIELD_BOX, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

const ForgotPasswordScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) {
      setError(t('errors.enterValidEmail'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      await forgotPassword(email.trim().toLowerCase());
      setSent(true);
    } catch (err) {
      setError(userFacingError(t, err, t('errors.somethingWrong')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.back}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>

        {sent ? (
          <View style={styles.successBox}>
            <Ionicons name="mail-outline" size={40} color={COLORS.accent} />
            <Text style={styles.title}>{t('auth.checkInbox')}</Text>
            <RichText
              text={t('auth.resetLinkSent', { email }) + '\n'}
              style={styles.subtitle}
              boldStyle={styles.subtitleBold}
            />
            <Text style={styles.browserNote}>{t('auth.resetOpensInBrowser')}</Text>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <Text style={styles.btnText}>{loading ? t('common.sending') : t('auth.resendLink')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.link}>{t('auth.backToSignIn')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.title}>{t('auth.forgotPasswordTitle')}</Text>
            <Text style={styles.subtitle}>
              {t('auth.forgotPasswordSubtitle')}
            </Text>

            <View style={styles.fieldWrapper}>
              <Text style={styles.label}>{t('auth.emailLabel')}</Text>
              <TextInput
                style={[styles.input, error && styles.inputError]}
                value={email}
                onChangeText={v => { setEmail(v); setError(''); }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </View>

            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <Text style={styles.btnText}>{loading ? t('common.sending') : t('auth.sendResetLink')}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.link}>{t('auth.backToSignIn')}</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.page },
  scroll: { flexGrow: 1, padding: 24 },

  back: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, marginBottom: 16, alignItems: 'center', justifyContent: 'center' },

  title: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text, marginBottom: 8, letterSpacing: -0.3 },
  subtitle: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 21, marginBottom: 28 },
  subtitleBold: { fontWeight: '700', color: THEME.text },
  browserNote: {
    fontSize: TEXT.small, color: THEME.secondary, lineHeight: 19, textAlign: 'center',
    backgroundColor: THEME.surfaceMuted, borderRadius: RADIUS.control, padding: 12, marginBottom: 20,
  },

  fieldWrapper: { marginBottom: 16 },
  label: { fontSize: TEXT.small, fontWeight: '600', color: THEME.paragraph, marginBottom: 5 },
  input: FIELD_BOX,
  inputError: { borderColor: THEME.error },
  errorText: { fontSize: TEXT.label, color: THEME.error, marginTop: 4 },

  btn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },

  link: { textAlign: 'center', paddingVertical: 14, fontSize: TEXT.small, color: COLORS.accent, fontWeight: '500' },

  successBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
});

export default ForgotPasswordScreen;
