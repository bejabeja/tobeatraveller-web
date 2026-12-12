import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { countMaintenanceDue, getVehicle, isNetworkError } from '@tobeatraveller/shared';
import { cacheGet, cacheSet, vehicleCacheKey } from '../utils/offlineCache';

const loadVehicle = async (userId) => {
  try {
    const vehicle = await getVehicle();
    cacheSet(vehicleCacheKey(userId), vehicle);
    return vehicle;
  } catch (err) {
    return isNetworkError(err) ? cacheGet(vehicleCacheKey(userId)) : null;
  }
};

// On the home screen only when something on the van is near or past due: nothing to say otherwise.
const MaintenanceDueNotice = ({ navigation, userId }) => {
  const { t } = useTranslation();
  const [dueCount, setDueCount] = useState(0);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    loadVehicle(userId).then((vehicle) => {
      if (!cancelled && vehicle) setDueCount(countMaintenanceDue(vehicle.reminders));
    });
    return () => { cancelled = true; };
  }, [userId]);

  if (dueCount === 0) return null;
  return (
    <TouchableOpacity style={styles.notice} onPress={() => navigation.navigate('Vehicle')} accessibilityRole="button">
      <Text style={styles.text}>🔧 {t('vehicle.dueSummary', { count: dueCount })}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  notice: { backgroundColor: '#fef0c7', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  text: { color: '#93370d', fontWeight: '600', fontSize: 14 },
});

export default MaintenanceDueNotice;
