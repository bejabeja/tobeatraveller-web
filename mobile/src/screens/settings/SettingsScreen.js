import { useEffect, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import i18n, { changeLanguage } from '../../i18n';
import {
  APP_LANGUAGES, changePassword, changeUnverifiedEmail, deleteMyAccount, exportMyData, fetchNotificationPreferences,
  logoutUser, PASSWORD_MIN_LENGTH, selectAuthUser, selectMe, setUserInfo, toAppLanguage, userFacingError,
  updateNotificationPreferences,
} from '@tobeatraveller/shared';
import { COLORS, FIELD_BOX, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import BlockedPeopleCard from '../../components/BlockedPeopleCard';
import { RichText } from '../../components/RichText';
import { registerForPushNotifications } from '../../utils/pushNotifications';
import { clearDeviceSessionData } from '../../utils/session';
import { useOutbox } from '../../offline/useOutbox';
import { useAnalyticsConsent } from '../../hooks/useAnalyticsConsent';
import { ANALYTICS_CONSENT } from '../../utils/analytics';
import { FormSkeleton } from '../../components/Skeleton';

const NOTIFICATION_PREFERENCE_TOGGLES = [
  // Push only exists in the native app, not in the web build of mobile.
  ...(Platform.OS === 'web' ? [] : [{ key: 'pushEnabled', labelKey: 'settings.pushNotifications' }]),
  { key: 'notifyOnComment', labelKey: 'settings.notifyOnComment' },
  { key: 'notifyOnLike', labelKey: 'settings.notifyOnLike' },
  { key: 'notifyOnFollow', labelKey: 'settings.notifyOnFollow' },
  { key: 'notifyOnFriendStamps', labelKey: 'settings.notifyOnFriendStamps' },
  { key: 'notifyOnTripReminders', labelKey: 'settings.notifyOnTripReminders' },
  { key: 'notifyOnMaintenance', labelKey: 'settings.notifyOnMaintenance' },
];

// One row per setting, the same shape whatever it is: its name (and a line
// under it) on the left, and on the right its value, a control passed as
// `children`, or a chevron when it can be tapped. `option` rows are the
// choices a row unfolds, `selected` ticking the current one.
const SettingsRow = ({
  label, hint, value, children, onPress, disabled, expanded, first = false, danger = false, option = false, selected = false,
}) => {
  const trailing = children ?? (
    <View style={styles.rowTrailing}>
      {!!value && <Text style={styles.rowValue} numberOfLines={2}>{value}</Text>}
      {option && selected && <Ionicons name="checkmark" size={18} color={COLORS.accent} />}
      {onPress && !option && (
        <Ionicons name={expanded ? 'chevron-up' : expanded === false ? 'chevron-down' : 'chevron-forward'} size={16} color={THEME.secondary} />
      )}
    </View>
  );
  const content = (
    <>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, danger && styles.rowLabelDanger, option && selected && styles.rowLabelSelected]}>{label}</Text>
        {!!hint && <Text style={styles.rowHint}>{hint}</Text>}
      </View>
      {trailing}
    </>
  );
  const style = [styles.row, first && styles.rowFirst, option && styles.rowOption];
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <TouchableOpacity
      style={style}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, ...(option ? { selected } : {}), ...(expanded !== undefined ? { expanded } : {}) }}
    >
      {content}
    </TouchableOpacity>
  );
};

const SettingsScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const { consent: analyticsConsent, answer: answerAnalytics } = useAnalyticsConsent();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const user = meDetail ?? authUser;

  const currentLang = toAppLanguage(i18n.language);
  const currentLanguage = APP_LANGUAGES.find(language => language.code === currentLang);
  const [languagesOpen, setLanguagesOpen] = useState(false);

  const { changes: unsyncedChanges } = useOutbox();
  const [deleting, setDeleting] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showExportForm, setShowExportForm] = useState(false);
  const [exportPassword, setExportPassword] = useState('');
  const [exportError, setExportError] = useState('');
  const [notificationPreferences, setNotificationPreferences] = useState(null);
  const [updatingPreferenceKey, setUpdatingPreferenceKey] = useState(null);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailFormPassword, setEmailFormPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [changingEmail, setChangingEmail] = useState(false);

  useEffect(() => {
    fetchNotificationPreferences()
      .then(setNotificationPreferences)
      .catch(() => Alert.alert(t('errors.somethingWrong'), t('errors.notificationPreferencesLoadFailed')));
  }, [t]);

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <FormSkeleton />
      </View>
    );
  }

  const handleSignOut = async () => {
    await clearDeviceSessionData();
    dispatch(logoutUser());
  };

  // Signing out is not undone by asking, so it only asks when it would lose something:
  // the changes made without a connection that have not reached the server yet.
  const handleSignOutPress = () => {
    if (unsyncedChanges.length === 0) {
      handleSignOut();
      return;
    }
    Alert.alert(
      t('auth.confirmLogoutTitle'),
      t('offline.logoutLosesChanges', { count: unsyncedChanges.length }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('auth.logout'), style: 'destructive', onPress: handleSignOut },
      ]
    );
  };

  const toggleDeleteConfirm = () => {
    setDeleteInput('');
    setDeletePassword('');
    setDeleteError('');
    setShowDeleteConfirm(open => !open);
  };

  const handleDeleteAccount = async () => {
    if (deleteInput !== user?.username || !deletePassword) return;
    setDeleteError('');
    setDeleting(true);
    try {
      await deleteMyAccount(deletePassword);
      await clearDeviceSessionData();
      dispatch(logoutUser());
    } catch (error) {
      setDeleteError(userFacingError(t, error, t('errors.deleteAccountFailed')));
      setDeleting(false);
    }
  };

  const handleTogglePreference = async (key) => {
    const previousValue = notificationPreferences[key];
    setUpdatingPreferenceKey(key);
    setNotificationPreferences({ ...notificationPreferences, [key]: !previousValue });
    try {
      const updated = await updateNotificationPreferences({ [key]: !previousValue });
      setNotificationPreferences(updated);
      // Asks for the OS permission again if it was never granted on this device.
      if (key === 'pushEnabled' && updated.pushEnabled) registerForPushNotifications(i18n.language);
    } catch {
      setNotificationPreferences({ ...notificationPreferences, [key]: previousValue });
      Alert.alert(t('errors.somethingWrong'), t('errors.notificationPreferencesUpdateFailed'));
    } finally {
      setUpdatingPreferenceKey(null);
    }
  };

  const closePasswordForm = () => {
    setShowPasswordForm(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
  };

  const closeEmailForm = () => {
    setShowEmailForm(false);
    setNewEmail('');
    setEmailFormPassword('');
    setEmailError('');
  };

  const handleChangeEmail = async () => {
    setEmailError('');
    setChangingEmail(true);
    try {
      const email = newEmail.trim();
      await changeUnverifiedEmail({ email, currentPassword: emailFormPassword });
      dispatch(setUserInfo(meDetail.id));
      closeEmailForm();
      Alert.alert(t('emailVerification.changed', { email }));
    } catch (err) {
      setEmailError(userFacingError(t, err, t('errors.somethingWrong')));
    } finally {
      setChangingEmail(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword.trim().length < PASSWORD_MIN_LENGTH) {
      setPasswordError(t('errors.passwordMin'));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError(t('errors.passwordsDontMatch'));
      return;
    }
    setPasswordError('');
    setChangingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      closePasswordForm();
      Alert.alert(t('editProfile.passwordChanged'));
    } catch (err) {
      setPasswordError(userFacingError(t, err, t('errors.changePasswordFailed')));
    } finally {
      setChangingPassword(false);
    }
  };

  const toggleExportForm = () => {
    setExportPassword('');
    setExportError('');
    setShowExportForm(open => !open);
  };

  const handleDownloadData = async () => {
    setExportError('');
    setExporting(true);
    let data;
    try {
      data = await exportMyData(exportPassword);
    } catch (error) {
      setExportError(userFacingError(t, error, t('errors.exportDataFailed')));
      setExporting(false);
      return;
    }
    setShowExportForm(false);
    try {
      const file = new File(Paths.cache, 'tobeatraveller-my-data.json');
      file.write(JSON.stringify(data, null, 2));

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: t('editProfile.downloadData') });
      } else {
        Alert.alert(t('errors.somethingWrong'));
      }
    } catch {
      Alert.alert(t('errors.somethingWrong'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Fixed header */}
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity
          style={styles.headerBack}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('settings.title')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('settings.account')}</Text>
            {!!user?.email && <SettingsRow first label={t('auth.emailLabel')} value={user.email} />}
            {meDetail?.emailVerified === false && (
              <>
                <SettingsRow
                  label={t('emailVerification.changeLink')}
                  expanded={showEmailForm}
                  onPress={() => (showEmailForm ? closeEmailForm() : setShowEmailForm(true))}
                />
                {showEmailForm && (
                  <View style={styles.passwordForm}>
                    <Text style={styles.rowHint}>{t('emailVerification.changeDesc')}</Text>
                    <TextInput
                      style={[styles.input, { marginTop: 8 }]}
                      value={newEmail}
                      onChangeText={setNewEmail}
                      placeholder={t('emailVerification.newEmailLabel')}
                      placeholderTextColor={THEME.secondary}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                    />
                    <TextInput
                      style={[styles.input, { marginTop: 8 }]}
                      value={emailFormPassword}
                      onChangeText={setEmailFormPassword}
                      placeholder={t('emailVerification.passwordLabel')}
                      placeholderTextColor={THEME.secondary}
                      secureTextEntry
                    />
                    {!!emailError && <Text style={styles.errorText}>{emailError}</Text>}
                    <View style={styles.deleteConfirmActions}>
                      <TouchableOpacity style={styles.cancelBtn} onPress={closeEmailForm} disabled={changingEmail}>
                        <Text style={styles.cancelBtnText}>{t('common.cancel')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.primaryBtn, { flex: 1 }, (!newEmail.trim() || !emailFormPassword || changingEmail) && styles.btnDisabled]}
                        onPress={handleChangeEmail}
                        disabled={!newEmail.trim() || !emailFormPassword || changingEmail}
                      >
                        <Text style={styles.primaryBtnText}>
                          {changingEmail ? t('emailVerification.saving') : t('emailVerification.save')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </>
            )}
            <SettingsRow
              first={!user?.email}
              label={t('settings.language')}
              value={`${currentLanguage.flag} ${currentLanguage.name}`}
              expanded={languagesOpen}
              onPress={() => setLanguagesOpen(open => !open)}
            />
            {languagesOpen && APP_LANGUAGES.map(({ code, flag, name }) => (
              <SettingsRow
                key={code}
                option
                label={`${flag} ${name}`}
                selected={code === currentLang}
                onPress={() => { changeLanguage(code); setLanguagesOpen(false); }}
              />
            ))}
            <SettingsRow
              label={t('editProfile.changePassword')}
              expanded={showPasswordForm}
              onPress={() => (showPasswordForm ? closePasswordForm() : setShowPasswordForm(true))}
            />
            {showPasswordForm && (
                <View style={styles.passwordForm}>
                  <TextInput
                    style={styles.input}
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    placeholder={t('editProfile.currentPasswordLabel')}
                    placeholderTextColor={THEME.secondary}
                    secureTextEntry
                  />
                  <TextInput
                    style={[styles.input, { marginTop: 8 }]}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder={t('editProfile.newPasswordLabel')}
                    placeholderTextColor={THEME.secondary}
                    secureTextEntry
                  />
                  <TextInput
                    style={[styles.input, { marginTop: 8 }]}
                    value={confirmNewPassword}
                    onChangeText={setConfirmNewPassword}
                    placeholder={t('editProfile.confirmNewPasswordLabel')}
                    placeholderTextColor={THEME.secondary}
                    secureTextEntry
                  />
                  {!!passwordError && <Text style={styles.errorText}>{passwordError}</Text>}
                  <View style={styles.deleteConfirmActions}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={closePasswordForm}
                      disabled={changingPassword}
                    >
                      <Text style={styles.cancelBtnText}>{t('common.cancel')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.primaryBtn,
                        { flex: 1 },
                        (!currentPassword || !newPassword || !confirmNewPassword || changingPassword) && styles.btnDisabled,
                      ]}
                      onPress={handleChangePassword}
                      disabled={!currentPassword || !newPassword || !confirmNewPassword || changingPassword}
                    >
                      <Text style={styles.primaryBtnText}>
                        {changingPassword ? t('editProfile.changingPassword') : t('editProfile.changePassword')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('settings.plan')}</Text>
            <SettingsRow first label={t('settings.plan')} onPress={() => navigation.navigate('Subscription')} />
            <SettingsRow label={t('settings.inviteFriends')} onPress={() => navigation.navigate('Referral')} />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('settings.notifications')}</Text>
            {notificationPreferences && NOTIFICATION_PREFERENCE_TOGGLES.map(({ key, labelKey }, index) => (
              <SettingsRow key={key} first={index === 0} label={t(labelKey)}>
                <Switch
                  value={notificationPreferences[key]}
                  onValueChange={() => handleTogglePreference(key)}
                  disabled={updatingPreferenceKey === key}
                  accessibilityLabel={t(labelKey)}
                  trackColor={{ false: THEME.control, true: COLORS.accent }}
                  thumbColor="#fff"
                />
              </SettingsRow>
            ))}
          </View>

          <BlockedPeopleCard />

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('settings.yourData')}</Text>
            {/* The same answer as the first-launch notice. */}
            <SettingsRow first label={t('analyticsConsent.setting')} hint={t('analyticsConsent.settingHint')}>
              <Switch
                value={analyticsConsent === ANALYTICS_CONSENT.GRANTED}
                onValueChange={answerAnalytics}
                accessibilityLabel={t('analyticsConsent.setting')}
                trackColor={{ false: THEME.control, true: COLORS.accent }}
                thumbColor="#fff"
              />
            </SettingsRow>
            <SettingsRow
              label={t('editProfile.downloadData')}
              hint={t('editProfile.yourDataDesc')}
              expanded={showExportForm}
              onPress={toggleExportForm}
            />
            {showExportForm && (
                <View style={styles.passwordForm}>
                  <Text style={styles.deleteConfirmLabel}>{t('editProfile.downloadDataPasswordDesc')}</Text>
                  <TextInput
                    style={[styles.input, { marginTop: 6 }]}
                    value={exportPassword}
                    onChangeText={setExportPassword}
                    placeholder={t('editProfile.currentPasswordLabel')}
                    accessibilityLabel={t('editProfile.currentPasswordLabel')}
                    placeholderTextColor={THEME.secondary}
                    secureTextEntry
                    autoComplete="current-password"
                  />
                  {!!exportError && <Text style={styles.errorText} accessibilityRole="alert">{exportError}</Text>}
                  <View style={styles.deleteConfirmActions}>
                    <TouchableOpacity style={styles.cancelBtn} onPress={toggleExportForm} disabled={exporting}>
                      <Text style={styles.cancelBtnText}>{t('common.cancel')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.primaryBtn, { flex: 1 }, (!exportPassword || exporting) && styles.btnDisabled]}
                      onPress={handleDownloadData}
                      disabled={!exportPassword || exporting}
                    >
                      <Text style={styles.primaryBtnText}>
                        {exporting ? t('common.loading') : t('editProfile.downloadData')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('settings.legal')}</Text>
            <SettingsRow first label={t('legalTerms.documentTitle')} onPress={() => navigation.navigate('Terms')} />
            <SettingsRow label={t('legalPrivacy.documentTitle')} onPress={() => navigation.navigate('PrivacyPolicy')} />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('settings.help')}</Text>
            <SettingsRow first label={t('feedback.entry')} onPress={() => navigation.navigate('Feedback')} />
            <SettingsRow label={t('settings.contactUs')} hint={t('settings.contactUsHint')} onPress={() => navigation.navigate('Contact')} />
            <SettingsRow label={t('profile.signOut')} onPress={handleSignOutPress} />
          </View>

          <View style={[styles.card, styles.dangerCard]}>
            <Text style={[styles.cardTitle, styles.dangerTitle]}>{t('settings.dangerZone')}</Text>
            <SettingsRow
              first
              danger
              label={t('editProfile.deleteAccount')}
              hint={t('editProfile.dangerZoneDesc')}
              expanded={showDeleteConfirm}
              onPress={toggleDeleteConfirm}
            />
            {showDeleteConfirm && (
                <View style={styles.deleteConfirm}>
                  <RichText
                    text={t('editProfile.deleteAccountDesc', { username: user?.username })}
                    style={styles.deleteConfirmLabel}
                    boldStyle={styles.deleteConfirmLabelBold}
                  />
                  <TextInput
                    style={[styles.input, { marginTop: 6 }]}
                    value={deleteInput}
                    onChangeText={setDeleteInput}
                    placeholder={user?.username}
                    accessibilityLabel={t('editProfile.deleteAccountConfirmLabel')}
                    placeholderTextColor={THEME.secondary}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TextInput
                    style={[styles.input, { marginTop: 8 }]}
                    value={deletePassword}
                    onChangeText={setDeletePassword}
                    placeholder={t('editProfile.currentPasswordLabel')}
                    accessibilityLabel={t('editProfile.currentPasswordLabel')}
                    placeholderTextColor={THEME.secondary}
                    secureTextEntry
                    autoComplete="current-password"
                  />
                  {!!deleteError && <Text style={styles.errorText} accessibilityRole="alert">{deleteError}</Text>}
                  <View style={styles.deleteConfirmActions}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={toggleDeleteConfirm}
                      disabled={deleting}
                    >
                      <Text style={styles.cancelBtnText}>{t('common.cancel')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.dangerBtn,
                        { flex: 1 },
                        (deleteInput !== user?.username || !deletePassword || deleting) && styles.btnDisabled,
                      ]}
                      onPress={handleDeleteAccount}
                      disabled={deleteInput !== user?.username || !deletePassword || deleting}
                    >
                      <Text style={styles.dangerBtnText}>
                        {deleting ? t('editProfile.deleting') : t('editProfile.deleteAccount')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: THEME.page,
  },
  headerBack: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    flex: 1, fontSize: TEXT.page, fontWeight: '700',
    color: THEME.text,
  },
  headerSpacer: { width: 44 },

  scroll: { padding: 16, gap: 14 },

  card: {
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4,
  },
  cardTitle: {
    fontSize: TEXT.small, fontWeight: '700', color: THEME.secondary,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4,
  },

  // Tall enough to tap comfortably, with a line between rows.
  row: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    minHeight: 48, paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: THEME.line,
  },
  rowFirst: { borderTopWidth: 0 },
  rowOption: { paddingLeft: 12 },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { fontSize: TEXT.body, color: THEME.text },
  rowLabelDanger: { color: THEME.error, fontWeight: '600' },
  rowLabelSelected: { color: COLORS.accent, fontWeight: '600' },
  rowHint: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 18 },
  rowTrailing: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, maxWidth: '55%' },
  // Two lines, right-aligned: an email or "Ich lebe oder reise im Van" must not be cut short on a narrow screen.
  rowValue: { fontSize: TEXT.small, color: THEME.secondary, flexShrink: 1, textAlign: 'right' },

  passwordForm: { gap: 0, paddingBottom: 12 },
  errorText: { fontSize: TEXT.small, color: THEME.error, marginTop: 8 },
  primaryBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },

  input: FIELD_BOX,

  dangerCard: { borderWidth: 1, borderColor: THEME.error },
  dangerTitle: { color: THEME.error },
  dangerBtn: {
    backgroundColor: THEME.error, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
  },
  dangerBtnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.small },
  btnDisabled: { opacity: 0.4 },

  deleteConfirm: { gap: 8, paddingBottom: 12 },
  deleteConfirmLabel: { fontSize: TEXT.small, color: THEME.paragraph },
  deleteConfirmLabelBold: { fontWeight: '700' },
  deleteConfirmActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  cancelBtn: {
    flex: 1, borderWidth: 1.5, borderColor: THEME.control,
    borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', alignItems: 'center',
  },
  cancelBtnText: { color: THEME.paragraph, fontWeight: '600', fontSize: TEXT.small },
});

export default SettingsScreen;
