import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import VehicleTypeIcon from '../../components/VehicleTypeIcon';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  completeMaintenanceReminder, deleteMaintenanceReminder, describeMaintenanceDue, describeMaintenanceRepeat,
  formatNumber, getVehicle, isNetworkError, maintenanceTitle, selectAuthUser, userFacingError,
} from '@tobeatraveller/shared';
import { showAlert } from '../../utils/alert';
import { cacheGet, cacheSet, vehicleCacheKey } from '../../utils/offlineCache';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { MAINTENANCE_ICONS } from '../../utils/contentIcons';

const STATUS_COLORS = {
  overdue: { background: THEME.errorLight, text: THEME.error },
  soon: { background: THEME.warningLight, text: THEME.warningText },
  ok: { background: THEME.accentLight, text: COLORS.accent },
};

// The van's details and what it needs done, most urgent first. Without a connection the last
// copy is shown; changes need one, since the status of each reminder is worked out by the API.
const VehicleScreen = ({ navigation }) => {
  const { t, i18n } = useTranslation();
  const v = (key, vars) => t(`vehicle.${key}`, vars);
  const insets = useSafeAreaInsets();
  const userId = useSelector(selectAuthUser)?.id;
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [showingCopy, setShowingCopy] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    setFailed(false);
    try {
      const fresh = await getVehicle();
      setData(fresh);
      setShowingCopy(false);
      cacheSet(vehicleCacheKey(userId), fresh);
    } catch (err) {
      const kept = isNetworkError(err) ? await cacheGet(vehicleCacheKey(userId)) : null;
      if (kept) {
        setData(kept);
        setShowingCopy(true);
      } else {
        setFailed(true);
      }
    }
  }, [userId]);

  // Coming back from a form reads the van again: the order and status depend on the odometer.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const tellFailure = (err) => showAlert(
    t('errors.somethingWrong'),
    isNetworkError(err) ? v('needsConnection') : userFacingError(t, err, v('saveError')),
  );

  // Repeating by km, the next due needs the odometer: without one it is asked for first, or the
  // km part would be dropped (or, repeating only by km, there would be no next due at all).
  const needsKmFirst = (reminder) => reminder.intervalKm && data?.currentKm == null;

  const complete = async (reminder) => {
    if (needsKmFirst(reminder)) {
      showAlert(v('profileTitle'), t('validation.maintenanceDoneKmRequired'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: v('addProfile'), onPress: () => navigation.navigate('VehicleProfileForm', { vehicle: data?.vehicle }) },
      ]);
      return;
    }
    try {
      await completeMaintenanceReminder(reminder.id);
      await load();
    } catch (err) {
      tellFailure(err);
    }
  };

  const confirmDelete = (reminder) => showAlert(
    v('deleteConfirm'),
    v('deleteConfirmDesc', { title: maintenanceTitle(reminder, t) }),
    [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMaintenanceReminder(reminder.id);
            await load();
          } catch (err) {
            tellFailure(err);
          }
        },
      },
    ],
  );

  const vehicle = data?.vehicle;
  const reminders = data?.reminders ?? [];
  const summary = [
    vehicle?.vehicleType && t(`vehicle.types.${vehicle.vehicleType}`), vehicle?.make, vehicle?.model, vehicle?.year,
  ].filter(Boolean).join(' · ');

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel={t('common.back')}>
            <Ionicons name="chevron-back" size={24} color={THEME.text} />
          </TouchableOpacity>
          <Text style={styles.title}>{v('title')}</Text>
          {reminders.length > 0 && (
            <TouchableOpacity style={styles.newBtn} onPress={() => navigation.navigate('MaintenanceReminderForm')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.newBtnText}>+ {v('addReminder')}</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.purpose}>{v('purpose')}</Text>
      </View>
      {showingCopy && (
        <View style={styles.copyBanner}>
          <Text style={styles.copyBannerText}>{v('needsConnection')}</Text>
        </View>
      )}

      {failed && !data ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{v('loadError')}</Text>
          <TouchableOpacity onPress={load} accessibilityRole="button">
            <Text style={styles.link}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : !data ? (
        <View style={styles.center}><ActivityIndicator color={COLORS.accent} /></View>
      ) : (
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}>
          <View style={styles.card}>
            <View style={styles.profileMain}>
              <VehicleTypeIcon type="camper_van" size={30} color={COLORS.accent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName}>{vehicle?.name || v('profileTitle')}</Text>
                <Text style={styles.profileDetail}>{summary || v('profileEmpty')}</Text>
              </View>
            </View>
            <View style={styles.facts}>
              <View>
                <Text style={styles.factLabel}>{v('currentKmLabel')}</Text>
                <Text style={styles.factValue}>{data.currentKm != null ? v('currentKm', { km: formatNumber(data.currentKm, i18n.language) }) : v('noKm')}</Text>
              </View>
              {vehicle?.fuelType && (
                <View>
                  <Text style={styles.factLabel}>{v('fuelType')}</Text>
                  <Text style={styles.factValue}>{t(`vehicle.fuel.${vehicle.fuelType}`)}</Text>
                </View>
              )}
            </View>
            <TouchableOpacity style={styles.editBtn} onPress={() => navigation.navigate('VehicleProfileForm', { vehicle })} accessibilityRole="button">
              <Ionicons name="pencil-outline" size={16} color={COLORS.accent} />
              <Text style={styles.editBtnText}>{vehicle ? v('editProfile') : v('addProfile')}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>{v('remindersTitle')}</Text>
          {reminders.length === 0 ? (
            <View style={[styles.card, styles.empty]}>
              <Text style={styles.emptyText}>{v('emptyReminders')}</Text>
              <TouchableOpacity style={styles.newBtn} onPress={() => navigation.navigate('MaintenanceReminderForm')} accessibilityRole="button">
                <Text style={styles.newBtnText}>{v('addReminder')}</Text>
              </TouchableOpacity>
            </View>
          ) : reminders.map((reminder) => {
            const colors = STATUS_COLORS[reminder.status];
            const title = maintenanceTitle(reminder, t);
            const repeat = describeMaintenanceRepeat(reminder, t, i18n.language);
            return (
              <View key={reminder.id} style={styles.reminder}>
                <TouchableOpacity
                  style={styles.reminderMain}
                  onPress={() => navigation.navigate('MaintenanceReminderForm', { reminder })}
                  onLongPress={() => confirmDelete(reminder)}
                  accessibilityRole="button"
                  accessibilityHint={t('common.edit')}
                >
                  <MaterialCommunityIcons name={MAINTENANCE_ICONS[reminder.kind]} size={24} color={THEME.paragraph} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.reminderTitleRow}>
                      <Text style={styles.reminderTitle}>{title}</Text>
                      <Text style={[styles.status, { backgroundColor: colors.background, color: colors.text }]}>{t(`vehicle.status.${reminder.status}`)}</Text>
                    </View>
                    <Text style={styles.reminderDue}>{describeMaintenanceDue(reminder, t, i18n.language)}</Text>
                    {repeat && <Text style={styles.reminderMeta}>{repeat}</Text>}
                  </View>
                </TouchableOpacity>
                <View style={styles.reminderActions}>
                  <TouchableOpacity style={styles.doneBtn} onPress={() => complete(reminder)} accessibilityRole="button" accessibilityLabel={`${v('markDone')}: ${title}`}>
                    <Ionicons name="checkmark" size={16} color={COLORS.accent} />
                    <Text style={styles.doneBtnText}>{v('markDone')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => confirmDelete(reminder)} accessibilityRole="button" accessibilityLabel={`${t('common.delete')}: ${title}`}>
                    <Ionicons name="trash-outline" size={18} color={THEME.secondary} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },
  header: { backgroundColor: THEME.page },
  titleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  backBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flexGrow: 1, maxWidth: '62%', fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  purpose: { fontSize: TEXT.small, color: THEME.secondary, paddingHorizontal: 16, paddingBottom: 12 },
  newBtn: { flexShrink: 1, marginLeft: 8, backgroundColor: COLORS.primary, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 14 },
  newBtnText: { flexShrink: 1, textAlign: 'center', color: '#fff', fontWeight: '600', fontSize: TEXT.small },
  copyBanner: { paddingVertical: 6, paddingHorizontal: 16, backgroundColor: THEME.warningLight },
  copyBannerText: { fontSize: TEXT.label, color: THEME.warningText, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  errorText: { fontSize: TEXT.body, color: THEME.paragraph, textAlign: 'center' },
  link: { color: COLORS.accent, fontWeight: '700', textDecorationLine: 'underline' },
  scroll: { padding: 16, gap: 12 },
  card: { backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 16, gap: 12 },
  profileMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  profileName: { fontSize: TEXT.card, fontWeight: '700', color: THEME.text },
  profileDetail: { fontSize: TEXT.small, color: THEME.secondary, marginTop: 2 },
  facts: { flexDirection: 'row', gap: 24 },
  factLabel: { fontSize: TEXT.label, color: THEME.secondary },
  factValue: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text, marginTop: 2 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: TOUCH_SIZE },
  editBtnText: { color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small },
  sectionTitle: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text, marginTop: 8 },
  empty: { alignItems: 'center' },
  emptyText: { fontSize: TEXT.small, color: THEME.paragraph, textAlign: 'center' },
  reminder: {
    backgroundColor: THEME.surface, borderRadius: RADIUS.card, padding: 16, gap: 10,
  },
  reminderMain: { flexDirection: 'row', gap: 12 },
  reminderTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  reminderTitle: { fontSize: TEXT.body, fontWeight: '700', color: THEME.text },
  status: { fontSize: TEXT.label, fontWeight: '700', paddingVertical: 2, paddingHorizontal: 8, borderRadius: RADIUS.pill, overflow: 'hidden' },
  reminderDue: { fontSize: TEXT.small, color: THEME.text, marginTop: 3 },
  reminderMeta: { fontSize: TEXT.label, color: THEME.secondary, marginTop: 2 },
  reminderActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 36 },
  deleteBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
  doneBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: COLORS.accent,
    borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 12,
  },
  doneBtnText: { color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small },
});

export default VehicleScreen;
