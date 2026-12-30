import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  Dimensions, ImageBackground, KeyboardAvoidingView,
  Platform, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { ANALYTICS_EVENTS, checkUsernameAvailable, clearError as clearAuthError, PASSWORD_MIN_LENGTH, registerUser, selectAuthError, translateApiError } from '@tobeatraveller/shared';
import { trackEvent } from '../../utils/analytics';
import { COLORS, FIELD_BOX, RADIUS, shadow, TEXT, textShadow, THEME, TOUCH_SIZE } from '../../utils/styles';
import { RichText } from '../../components/RichText';
import { Ionicons } from '@expo/vector-icons';

const AUTH_BG = require('../../../assets/auth.webp');
const { height: SCREEN_H } = Dimensions.get('window');

const RegisterScreen = ({ navigation }) => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const authError = useSelector(selectAuthError);
  const isDuplicateEmail = authError === 'Email already in use';

  // A failed attempt on another screen must not greet someone who has not tried anything here.
  useEffect(() => { dispatch(clearAuthError()); }, [dispatch]);

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [usernameStatus, setUsernameStatus] = useState(null); // null | "checking" | "available" | "taken"
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  // Most people come without one: the field waits behind a link.
  const [referralOpen, setReferralOpen] = useState(false);

  const timer = useRef(null);
  const latestUsernameRef = useRef('');

  useEffect(() => {
    if (!username || username.length < 2 || /\s/.test(username)) {
      setUsernameStatus(null);
      return;
    }
    setUsernameStatus('checking');
    clearTimeout(timer.current);
    const requestedUsername = username;
    latestUsernameRef.current = requestedUsername;
    timer.current = setTimeout(async () => {
      const available = await checkUsernameAvailable(requestedUsername);
      if (latestUsernameRef.current !== requestedUsername) return;
      if (available === null) { setUsernameStatus(null); return; }
      setUsernameStatus(available ? 'available' : 'taken');
    }, 500);
    return () => clearTimeout(timer.current);
  }, [username]);

  const validate = () => {
    const e = {};
    if (!email.trim()) e.email = t('errors.emailRequired');
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = t('errors.invalidEmailAddress');
    if (!username.trim()) e.username = t('errors.usernameRequired');
    else if (username.length < 2) e.username = t('errors.usernameMin');
    else if (username.length > 50) e.username = t('errors.usernameMax');
    else if (/\s/.test(username)) e.username = t('errors.usernameNoSpaces');
    if (!password) e.password = t('errors.passwordRequired');
    else if (password.length < PASSWORD_MIN_LENGTH) e.password = t('errors.passwordMin');
    if (!ageConfirmed) e.ageConfirmed = t('errors.ageConfirmRequired');
    if (!termsAccepted) e.termsAccepted = t('errors.termsRequired');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRegister = async () => {
    if (!validate() || usernameStatus === 'taken') return;
    setLoading(true);
    try {
      await dispatch(registerUser(
        {
          email: email.trim(), username: username.trim(), password, termsAccepted, ageConfirmed,
          referralCode: referralCode.trim() || undefined,
          language: i18n.resolvedLanguage,
        },
        () => {
          trackEvent(ANALYTICS_EVENTS.USER_SIGNED_UP, { source: null, referred: Boolean(referralCode.trim()) });
          navigation.navigate('Onboarding');
        }
      ));
    } catch {
      // authError below already reflects the failure; this only avoids an unhandled rejection.
    } finally {
      setLoading(false);
    }
  };

  const clearError = (field) => {
    setErrors(p => ({ ...p, [field]: null }));
    if (authError) dispatch(clearAuthError());
  };

  const [termsPrefix, termsMiddle, termsSuffix] = t('auth.termsAccept', { terms: '@@TERMS@@', privacy: '@@PRIVACY@@' }).split(/@@TERMS@@|@@PRIVACY@@/);

  return (
    <View style={styles.root}>
      <ImageBackground source={AUTH_BG} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(0,26,51,0.15)', 'rgba(0,26,51,0.72)']}
        locations={[0, 0.85]}
        style={StyleSheet.absoluteFill}
      />

      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Branding: flex:1 fills all space above the sheet */}
        <View style={[styles.branding, { paddingTop: insets.top + 20 }]}>
          <Text style={styles.brandName}>ToBeATraveller</Text>
          <Text style={styles.tagline}>{t('auth.taglineRegister')}</Text>
        </View>

        {/* Sheet: flex:0 sizes to content */}
        <View style={styles.sheetOuter}>
          <View style={styles.sheetInner}>
            <ScrollView
              style={{ maxHeight: SCREEN_H * 0.72 }}
              contentContainerStyle={[styles.sheetContent, { paddingBottom: Math.max(insets.bottom, 8) + 20 }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <View style={styles.handle} />
              <Text style={styles.title}>{t('auth.createAccount')}</Text>
              <Text style={styles.subtitle}>{t('auth.createAccountSubtitle')}</Text>

              <Field
                label={t("auth.emailLabel")}
                value={email}
                onChangeText={v => { setEmail(v); clearError('email'); }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                autoComplete="email"
                error={errors.email}
              />

              <Field
                label={t("auth.usernameLabel")}
                value={username}
                onChangeText={v => { setUsername(v); clearError('username'); }}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
                autoComplete="username-new"
                error={errors.username}
                right={
                  usernameStatus && (
                    <View style={[styles.usernamePill, styles[`pill_${usernameStatus}`]]}>
                      <Text style={[styles.usernameText, styles[`pillText_${usernameStatus}`]]}>
                        {usernameStatus === 'checking'  && t('common.checking')}
                        {usernameStatus === 'available' && t('auth.usernameAvailable')}
                        {usernameStatus === 'taken'     && t('auth.usernameTaken')}
                      </Text>
                    </View>
                  )
                }
              />

              <Field
                label={t("auth.passwordLabel")}
                value={password}
                onChangeText={v => { setPassword(v); clearError('password'); }}
                secureTextEntry={!showPassword}
                textContentType="newPassword"
                autoComplete="password-new"
                error={errors.password}
                right={
                  <TouchableOpacity
                    onPress={() => setShowPassword(s => !s)}
                    style={styles.eyeBtn}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  >
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={THEME.secondary} />
                  </TouchableOpacity>
                }
              />
              <Text style={fieldStyles.hint}>{t('errors.passwordMin')}</Text>

              {referralOpen ? (
                <>
                  <Field
                    label={t('referral.signupCodeLabel')}
                    value={referralCode}
                    onChangeText={setReferralCode}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoFocus
                    placeholder={t('referral.signupCodePlaceholder')}
                  />
                  <Text style={fieldStyles.hint}>{t('referral.signupCodeHint')}</Text>
                </>
              ) : (
                <TouchableOpacity onPress={() => setReferralOpen(true)} accessibilityRole="button" style={styles.referralToggle}>
                  <Text style={styles.referralToggleText}>{t('referral.signupCodeToggle')}</Text>
                </TouchableOpacity>
              )}

              {/* Age + Terms consent */}
              <View style={styles.consentBox}>
                <TouchableOpacity
                  style={styles.consentRow}
                  onPress={() => { setAgeConfirmed(v => !v); setErrors(e => ({ ...e, ageConfirmed: null })); }}
                  activeOpacity={0.8}
                >
                  <View style={[styles.checkbox, ageConfirmed && styles.checkboxChecked, errors.ageConfirmed && styles.checkboxError]}>
                    {ageConfirmed && <Ionicons name="checkmark" size={16} color="#fff" />}
                  </View>
                  <RichText
                    text={t('auth.ageConfirm')}
                    style={[styles.consentText, errors.ageConfirmed && styles.consentTextError]}
                    boldStyle={[styles.consentTextBold, errors.ageConfirmed && styles.consentTextError]}
                  />
                </TouchableOpacity>
                {errors.ageConfirmed ? <Text style={styles.consentError}>{errors.ageConfirmed}</Text> : null}

                <TouchableOpacity
                  style={styles.consentRow}
                  onPress={() => { setTermsAccepted(v => !v); setErrors(e => ({ ...e, termsAccepted: null })); }}
                  activeOpacity={0.8}
                >
                  <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked, errors.termsAccepted && styles.checkboxError]}>
                    {termsAccepted && <Ionicons name="checkmark" size={16} color="#fff" />}
                  </View>
                  <Text style={[styles.consentText, errors.termsAccepted && styles.consentTextError]}>
                    {termsPrefix}
                    <Text style={styles.consentLink} onPress={() => navigation.navigate('Terms')}>{t('auth.termsOfService')}</Text>
                    {termsMiddle}
                    <Text style={styles.consentLink} onPress={() => navigation.navigate('PrivacyPolicy')}>{t('auth.privacyPolicy')}</Text>
                    {termsSuffix}
                  </Text>
                </TouchableOpacity>
                {errors.termsAccepted ? <Text style={styles.consentError}>{errors.termsAccepted}</Text> : null}
              </View>

              {authError && Object.keys(errors).length === 0 && (
                isDuplicateEmail ? (
                  <Text style={styles.authError}>
                    {t('auth.emailInUse')}{' '}
                    <Text
                      style={styles.authErrorLink}
                      onPress={() => navigation.navigate('Login', { email: email.trim() })}
                    >
                      {t('auth.alreadyHaveAccount')} {t('auth.signInLink')}
                    </Text>
                  </Text>
                ) : (
                  <Text style={styles.authError}>{translateApiError(t, authError, t('auth.registrationFailed'))}</Text>
                )
              )}

              <TouchableOpacity
                style={[styles.btn, (loading || usernameStatus === 'taken') && styles.btnDisabled]}
                onPress={handleRegister}
                disabled={loading || usernameStatus === 'taken'}
                activeOpacity={0.85}
              >
                <Text style={styles.btnText}>{loading ? t('common.loading') : t('auth.createAccount')}</Text>
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity onPress={() => navigation.navigate('Login')} activeOpacity={0.7}>
                <Text style={styles.link}>
                  {t('auth.alreadyHaveAccount')} <Text style={styles.linkAccent}>{t('auth.signInLink')}</Text>
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => navigation.navigate('Tabs')} activeOpacity={0.7}>
                <Text style={styles.browse}>{t('auth.exploreWithout')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const Field = ({ label, error, right, ...inputProps }) => (
  <View style={fieldStyles.wrapper}>
    <Text style={fieldStyles.label}>{label}</Text>
    <View style={[fieldStyles.row, error && fieldStyles.rowError]}>
      <TextInput style={fieldStyles.input} placeholderTextColor={THEME.secondary} accessibilityLabel={label} {...inputProps} />
      {right}
    </View>
    {error ? <Text style={fieldStyles.error}>{error}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#001a33' },
  kav: { flex: 1 },

  branding: {
    flex: 1,
    paddingHorizontal: 28,
    paddingBottom: 28,
    justifyContent: 'flex-end',
  },
  brandName: {
    fontSize: TEXT.subsection, fontWeight: '700', color: '#fff', letterSpacing: -0.3, marginBottom: 14,
    ...textShadow(1, 0.3, 4),
  },
  tagline: {
    fontSize: 28, fontWeight: '700', color: '#fff', lineHeight: 34, letterSpacing: -0.5,
    ...textShadow(1, 0.25, 4),
  },

  sheetOuter: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    backgroundColor: THEME.surface,
    ...shadow(-8, 0.15, 24, 20),
  },
  sheetInner: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  sheetContent: { paddingHorizontal: 24 },

  handle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: THEME.line,
    alignSelf: 'center', marginTop: 12, marginBottom: 20,
  },
  title: { fontSize: TEXT.page, fontWeight: '700', color: THEME.text, letterSpacing: -0.3, marginBottom: 4 },
  subtitle: { fontSize: TEXT.small, color: THEME.secondary, marginBottom: 16 },

  consentBox: { marginBottom: 4 },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOUCH_SIZE },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: THEME.secondary,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  checkboxChecked: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  checkboxError: { borderColor: THEME.error, borderWidth: 2 },
  consentTextError: { color: THEME.error },
  consentText: { fontSize: TEXT.small, color: THEME.paragraph, lineHeight: 19, flex: 1 },
  consentTextBold: { fontWeight: '700', color: THEME.text },
  consentLink: { color: COLORS.accent, fontWeight: '500' },
  referralToggle: { alignSelf: 'flex-start', minHeight: TOUCH_SIZE, justifyContent: 'center' },
  referralToggleText: { color: COLORS.accent, fontSize: TEXT.small, fontWeight: '600' },
  consentError: { fontSize: TEXT.label, color: THEME.error, marginLeft: 34 },
  authError: { color: THEME.error, fontSize: TEXT.small, textAlign: 'center', marginBottom: 4 },
  authErrorLink: { fontWeight: '700', textDecorationLine: 'underline' },

  btn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center', marginTop: 8, marginBottom: 10,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },

  divider: { height: 1, backgroundColor: THEME.line, marginTop: 16, marginBottom: 4 },

  link: { textAlign: 'center', color: THEME.secondary, fontSize: TEXT.small, paddingVertical: 14 },
  linkAccent: { color: COLORS.accent, fontWeight: '600' },
  browse: { textAlign: 'center', color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small, paddingVertical: 14 },

  usernamePill: {
    borderRadius: RADIUS.pill,
    paddingVertical: 3, paddingHorizontal: 8,
    marginRight: 10, flexShrink: 0,
  },
  pill_checking: { backgroundColor: THEME.surfaceMuted },
  pill_available: { backgroundColor: THEME.accentLight },
  pill_taken: { backgroundColor: THEME.errorLight },
  usernameText: { fontSize: TEXT.label, fontWeight: '600' },
  pillText_checking: { color: THEME.secondary },
  pillText_available: { color: COLORS.accent },
  pillText_taken: { color: THEME.error },

  eyeBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
});

const fieldStyles = StyleSheet.create({
  wrapper: { marginBottom: 14 },
  label: { marginBottom: 6, fontSize: TEXT.small, fontWeight: '600', color: THEME.text },
  row: { ...FIELD_BOX, flexDirection: 'row', alignItems: 'center', paddingVertical: 0, paddingRight: 4 },
  rowError: { borderColor: THEME.error },
  input: { flex: 1, minWidth: 0, minHeight: TOUCH_SIZE, fontSize: FIELD_BOX.fontSize, color: FIELD_BOX.color },
  error: { marginTop: 4, fontSize: TEXT.small, color: THEME.error },
  hint: { marginTop: -8, marginBottom: 12, fontSize: TEXT.small, color: THEME.secondary },
});

export default RegisterScreen;
