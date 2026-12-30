import { Ionicons } from '@expo/vector-icons';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import AppButton from '../../components/AppButton';
import { PAGE_GUTTER, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { Card } from './ItineraryFormShared';

// What creating and editing a trip share: the title with the way back, the form, and its one button
// always in sight. `under` goes under the title.
export const TripFormScreen = ({ title, onBack, under, submitLabel, onSubmit, submitting, scrollRef, children }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.back} onPress={onBack} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
      </View>
      {under}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <AppButton label={submitLabel} onPress={onSubmit} disabled={submitting} />
      </View>
    </KeyboardAvoidingView>
  );
};

export const CoverPhotoCard = ({ uri, onPick }) => {
  const { t } = useTranslation();
  return (
    <Card title={t('itineraryForm.coverPhotoTitle')}>
      {uri ? (
        <>
          <Image source={{ uri }} style={styles.photo} resizeMode="cover" />
          <AppButton kind="outline" style={styles.changePhoto} label={t('createItinerary.changePhoto')} onPress={onPick} />
        </>
      ) : (
        <TouchableOpacity style={[styles.photo, styles.photoEmpty]} onPress={onPick} accessibilityRole="button">
          <Ionicons name="image-outline" size={28} color={THEME.paragraph} />
          <Text style={styles.photoEmptyText}>{t('createItinerary.addCoverPhoto')}</Text>
        </TouchableOpacity>
      )}
    </Card>
  );
};

// Something to bear in mind before going on.
export const ReviewNote = ({ children }) => (
  <View style={styles.note}><Text style={styles.noteText}>{children}</Text></View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.page },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: PAGE_GUTTER - 10, paddingBottom: 8 },
  back: { width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },
  scroll: { paddingHorizontal: PAGE_GUTTER, paddingTop: 8, paddingBottom: 32, gap: 16 },
  footer: { paddingTop: 12, paddingHorizontal: PAGE_GUTTER, borderTopWidth: 1, borderTopColor: THEME.line, backgroundColor: THEME.surface },
  note: { padding: 14, borderRadius: RADIUS.control, backgroundColor: THEME.warningLight },
  noteText: { fontSize: TEXT.small, lineHeight: 20, color: THEME.warningText },
  photo: { width: '100%', height: 180, borderRadius: RADIUS.control },
  photoEmpty: {
    alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: THEME.control,
  },
  photoEmptyText: { fontSize: TEXT.small, fontWeight: '500', color: THEME.secondary },
  changePhoto: { alignSelf: 'flex-start', marginTop: 12 },
});
