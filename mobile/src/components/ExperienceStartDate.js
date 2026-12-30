import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { experienceDates, formatTripDates, isCalendarDay, localCalendarDay } from '@tobeatraveller/shared';
import { COLORS, FIELD_BOX, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';
import DateField from './DateField';

const CALENDAR_DAY_LENGTH = 'YYYY-MM-DD'.length;

// When an experience starts, if its traveller knows: it can be left empty
// and the experience is planned by its days alone. Only the web build types
// the day, so only there can it be one that doesn't exist.
const ExperienceStartDate = ({ value, days, onChange }) => {
  const { t, i18n } = useTranslation();
  const ce = (key) => t(`createExperience.${key}`);
  const valid = isCalendarDay(value);
  // From today on, unless it's being edited and already started earlier.
  const today = localCalendarDay();
  const earliestDay = valid && value < today ? value : today;
  const invalid = value.length >= CALENDAR_DAY_LENGTH && !valid;

  return (
    <View style={styles.section}>
      <Text style={styles.label}>{ce('whenLeaving')}</Text>
      <Text style={styles.hint}>{ce('whenLeavingHint')}</Text>
      <View style={styles.row}>
        <DateField
          style={[styles.input, invalid && styles.inputError]}
          value={value}
          onChange={onChange}
          minimumDate={earliestDay}
          accessibilityLabel={ce('whenLeaving')}
        />
        {value.length > 0 && (
          <TouchableOpacity style={styles.clear} onPress={() => onChange('')} accessibilityRole="button">
            <Text style={styles.clearText}>{ce('notSureYet')}</Text>
          </TouchableOpacity>
        )}
      </View>
      {invalid && <Text style={styles.error}>{ce('invalidDate')}</Text>}
      {valid && (
        <Text style={styles.range}>{formatTripDates(value, experienceDates(value, days).endDate, i18n.language)}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  section: { gap: 6 },
  label: { fontSize: TEXT.small, fontWeight: '600', color: THEME.text },
  hint: { fontSize: TEXT.small, lineHeight: 20, color: THEME.secondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: {
    ...FIELD_BOX, minWidth: 150, justifyContent: 'center',
  },
  inputError: { borderColor: THEME.error },
  clear: { minHeight: TOUCH_SIZE, justifyContent: 'center' },
  clearText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
  error: { fontSize: TEXT.small, color: THEME.error },
  range: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
});

export default ExperienceStartDate;
