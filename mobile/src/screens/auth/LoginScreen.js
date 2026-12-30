import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  Dimensions, ImageBackground, KeyboardAvoidingView,
  Platform, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { clearError as clearAuthError, loginUser, selectAuthError, translateApiError } from '@tobeatraveller/shared';
import { COLORS, FIELD_BOX, RADIUS, shadow, TEXT, textShadow, THEME, TOUCH_SIZE } from '../../utils/styles';
import { Ionicons } from '@expo/vector-icons';

const AUTH_BG = require('../../../assets/auth.webp');
const { height: SCREEN_H } = Dimensions.get('window');
const GUEST_EMAIL = 'test.tobeatraveller@gmail.com';
const GUEST_PASSWORD = 'testtest';

const LoginScreen = ({ navigation, route }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const authError = useSelector(selectAuthError);

  // A failed attempt on another screen must not greet someone who has not tried anything here.
  useEffect(() => { dispatch(clearAuthError()); }, [dispatch]);

  const [email, setEmail] = useState(route?.params?.email ?? '');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (route?.params?.email) setEmail(route.params.email);
  }, [route?.params?.email]);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const e = {};
    if (!email.trim()) e.email = t('errors.emailRequired');
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = t('errors.invalidEmailAddress');
    if (!password) e.password = t('errors.passwordRequired');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await dispatch(loginUser({ email: email.trim(), password }));
    } catch {
      // authError below already reflects the failure; this only avoids an unhandled rejection.
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setGuestLoading(true);
    try {
      await dispatch(loginUser({ email: GUEST_EMAIL, password: GUEST_PASSWORD }));
    } catch {
      // authError below already reflects the failure; this only avoids an unhandled rejection.
    } finally {
      setGuestLoading(false);
    }
  };

  const clearError = (field) => {
    setErrors(p => ({ ...p, [field]: null }));
    if (authError) dispatch(clearAuthError());
  };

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
          <Text style={styles.tagline}>{t('auth.taglineLogin')}</Text>
        </View>

        {/* Sheet: flex:0 sizes to content */}
        <View style={styles.sheetOuter}>
          <View style={styles.sheetInner}>
            <ScrollView
              style={{ maxHeight: SCREEN_H * 0.65 }}
              contentContainerStyle={[styles.sheetContent, { paddingBottom: Math.max(insets.bottom, 8) + 20 }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <View style={styles.handle} />
              <Text style={styles.title}>{t('auth.welcomeBack')}</Text>
              <Text style={styles.subtitle}>{t('auth.signInSubtitle')}</Text>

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
                label={t("auth.passwordLabel")}
                value={password}
                onChangeText={v => { setPassword(v); clearError('password'); }}
                secureTextEntry={!showPassword}
                textContentType="password"
                autoComplete="password"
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

              <TouchableOpacity
                style={styles.forgotBtn}
                onPress={() => navigation.navigate('ForgotPassword')}
                activeOpacity={0.7}
              >
                <Text style={styles.forgotText}>{t('auth.forgotPassword')}</Text>
              </TouchableOpacity>

              {authError && Object.keys(errors).length === 0 && (
                <Text style={styles.authError}>{translateApiError(t, authError, t('auth.loginFailed'))}</Text>
              )}

              <TouchableOpacity
                style={[styles.btn, loading && styles.btnDisabled]}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.85}
              >
                <Text style={styles.btnText}>{loading ? t('auth.signingIn') : t('auth.signIn')}</Text>
              </TouchableOpacity>

              {__DEV__ && (
                <TouchableOpacity
                  style={[styles.guestBtn, guestLoading && styles.btnDisabled]}
                  onPress={handleGuest}
                  disabled={guestLoading}
                  activeOpacity={0.8}
                >
                  <Text style={styles.guestBtnText}>{guestLoading ? t('common.loading') : t('auth.continueAsGuest')}</Text>
                </TouchableOpacity>
              )}

              <View style={styles.divider} />

              <TouchableOpacity onPress={() => navigation.navigate('Register')} activeOpacity={0.7}>
                <Text style={styles.link}>
                  {t('auth.noAccount')} <Text style={styles.linkAccent}>{t('auth.createAccountLink')}</Text>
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

  forgotBtn: { alignSelf: 'flex-end', minHeight: TOUCH_SIZE, justifyContent: 'center' },
  forgotText: { fontSize: TEXT.small, color: THEME.secondary },
  authError: { color: THEME.error, fontSize: TEXT.small, textAlign: 'center', marginBottom: 4 },

  btn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center', marginTop: 8, marginBottom: 10,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },

  guestBtn: {
    borderWidth: 1, borderStyle: 'dashed', borderColor: THEME.control,
    borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center', marginBottom: 4,
  },
  guestBtnText: { color: THEME.secondary, fontSize: TEXT.small },

  divider: { height: 1, backgroundColor: THEME.line, marginTop: 16, marginBottom: 4 },

  link: { textAlign: 'center', color: THEME.secondary, fontSize: TEXT.small, paddingVertical: 14 },
  linkAccent: { color: COLORS.accent, fontWeight: '600' },
  browse: { textAlign: 'center', color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small, paddingVertical: 14 },

  eyeBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
});

const fieldStyles = StyleSheet.create({
  wrapper: { marginBottom: 14 },
  label: { marginBottom: 6, fontSize: TEXT.small, fontWeight: '600', color: THEME.text },
  row: { ...FIELD_BOX, flexDirection: 'row', alignItems: 'center', paddingVertical: 0, paddingRight: 4 },
  rowError: { borderColor: THEME.error },
  input: { flex: 1, minWidth: 0, minHeight: TOUCH_SIZE, fontSize: FIELD_BOX.fontSize, color: FIELD_BOX.color },
  error: { marginTop: 4, fontSize: TEXT.small, color: THEME.error },
});

export default LoginScreen;
