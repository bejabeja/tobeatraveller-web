import { StyleSheet } from 'react-native';
import { COLORS, PAGE_GUTTER, RADIUS, TEXT, textShadow, THEME, TOUCH_SIZE } from '../../utils/styles';

const HERO_BUTTON = {
  height: TOUCH_SIZE, borderRadius: TOUCH_SIZE / 2,
  backgroundColor: 'rgba(255,255,255,0.92)',
  alignItems: 'center', justifyContent: 'center',
};
const AVATAR = {
  width: 34, height: 34, borderRadius: 17,
  backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center',
  flexShrink: 0, overflow: 'hidden',
};

export const styles = StyleSheet.create({
  keyboardAvoider: { flex: 1, backgroundColor: THEME.page },
  container: { flex: 1, backgroundColor: THEME.page },
  errorScreen: { flex: 1, backgroundColor: THEME.page, alignItems: 'center', justifyContent: 'center', padding: PAGE_GUTTER },
  errorBackBtn: { position: 'absolute', left: 12, width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
  errorRetryBtn: { marginTop: 16 },
  errorText: { textAlign: 'center', color: THEME.secondary, fontSize: TEXT.body },

  // Hero
  heroContainer: { position: 'relative' },
  heroImage: { width: '100%', height: 420 },
  backBtn: { position: 'absolute', left: 16, width: TOUCH_SIZE, ...HERO_BUTTON },
  heroActions: { position: 'absolute', right: 16, flexDirection: 'row', gap: 12 },
  actionBtn: { width: TOUCH_SIZE, ...HERO_BUTTON },
  likeBtn: { width: 'auto', paddingHorizontal: 14, flexDirection: 'row', gap: 6 },
  likeCountText: { fontSize: TEXT.small, fontWeight: '600', color: THEME.text },
  heroContent: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: PAGE_GUTTER, paddingBottom: 24 },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: RADIUS.pill, paddingVertical: 4, paddingHorizontal: 12, marginBottom: 10,
  },
  badgeText: { color: '#fff', fontSize: TEXT.label, fontWeight: '600' },
  heroTitle: { fontSize: TEXT.page, fontWeight: '700', color: '#fff', marginBottom: 12, lineHeight: 31, ...textShadow(1, 0.4, 4) },
  heroMeta: { flexDirection: 'row', alignItems: 'center', columnGap: 14, rowGap: 8, flexWrap: 'wrap' },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH_SIZE },
  authorAvatar: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.accent,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  authorAvatarImg: { width: 28, height: 28, borderRadius: 14 },
  authorAvatarInitial: { color: '#fff', fontSize: TEXT.label, fontWeight: '700' },
  authorName: { color: '#fff', fontSize: TEXT.small, fontWeight: '600', ...textShadow(1, 0.3, 2) },
  heroFact: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroFactText: { color: '#fff', fontSize: TEXT.small, ...textShadow(1, 0.3, 2) },

  // Body
  body: { paddingHorizontal: PAGE_GUTTER, paddingTop: 16, paddingBottom: 32, gap: 24 },
  sectionTitle: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text, marginBottom: 12 },
  description: { fontSize: TEXT.body, color: THEME.paragraph, lineHeight: 24 },
  card: { padding: 16, borderRadius: RADIUS.card, backgroundColor: THEME.surface },
  cardTitle: { fontSize: TEXT.card, fontWeight: '600', color: THEME.text, marginBottom: 8 },
  placesEmptyText: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 21, marginBottom: 12 },

  // For a visitor without an account
  guestCta: { marginHorizontal: PAGE_GUTTER, marginBottom: 32, padding: 20, borderRadius: RADIUS.card, backgroundColor: THEME.accentLight },
  guestCtaTitle: { fontSize: TEXT.card, fontWeight: '600', color: THEME.text, textAlign: 'center' },
  guestCtaText: { fontSize: TEXT.small, color: THEME.paragraph, textAlign: 'center', lineHeight: 21, marginTop: 6, marginBottom: 14 },
  guestCtaLogin: { fontSize: TEXT.small, color: THEME.secondary, textAlign: 'center', paddingTop: 14, paddingBottom: 8 },
  guestCtaLoginAccent: { color: COLORS.accent, fontWeight: '600' },

  // Comments
  loginPrompt: { color: COLORS.accent, fontSize: TEXT.body, fontWeight: '600', paddingVertical: 12 },
  commentsMore: { alignItems: 'center', marginTop: 8 },
  commentsRetry: { color: COLORS.accent, fontSize: TEXT.body, fontWeight: '600', paddingVertical: 12 },
  noComments: { color: THEME.secondary, fontSize: TEXT.small, marginBottom: 4 },
  commentForm: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  commentFormAvatar: { ...AVATAR, marginTop: 5 },
  commentFormRight: { flex: 1 },
  commentInput: {
    borderWidth: 1.5, borderColor: THEME.control, borderRadius: RADIUS.control,
    paddingHorizontal: 12, paddingVertical: 11,
    fontSize: TEXT.body, color: THEME.text, minHeight: TOUCH_SIZE, maxHeight: 120,
  },
  commentFormActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 8 },
  commentCancel: { fontSize: TEXT.small, fontWeight: '600', color: THEME.secondary, paddingVertical: 12, paddingHorizontal: 10 },
  commentPostBtn: {
    borderWidth: 1.5, borderColor: COLORS.accent, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 16,
  },
  commentPostBtnDisabled: { opacity: 0.5 },
  commentPostBtnText: { color: COLORS.accent, fontSize: TEXT.small, fontWeight: '600' },
  commentCard: { flexDirection: 'row', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: THEME.line },
  commentCardHighlighted: { backgroundColor: THEME.accentLight, marginHorizontal: -16, paddingHorizontal: 16 },
  commentAvatar: AVATAR,
  commentAvatarImg: { width: 34, height: 34, borderRadius: 17 },
  commentAvatarInitial: { color: '#fff', fontSize: 13, fontWeight: '700' },
  commentBody: { flex: 1 },
  commentHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  commentAuthor: { fontSize: TEXT.small, fontWeight: '600', color: THEME.text },
  commentTime: { fontSize: TEXT.label, color: THEME.secondary, flex: 1 },
  commentDeleteBtn: { padding: 6 },
  commentContent: { fontSize: TEXT.small, color: THEME.paragraph, lineHeight: 21 },
});
