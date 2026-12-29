import { StyleSheet } from 'react-native';
import { COLORS, textShadow } from '../../utils/styles';

export const styles = StyleSheet.create({
  keyboardAvoider: { flex: 1 },
  guestCta: {
    margin: 16, marginTop: 8, padding: 20, borderRadius: 16,
    backgroundColor: '#FFF7F2', alignItems: 'center',
  },
  guestCtaTitle: { fontSize: 17, fontWeight: '800', color: '#111827', textAlign: 'center' },
  guestCtaText: { fontSize: 13, color: '#6b7280', textAlign: 'center', lineHeight: 19, marginTop: 6, marginBottom: 14 },
  guestCtaButton: { backgroundColor: COLORS.primary, borderRadius: 999, paddingVertical: 11, paddingHorizontal: 26 },
  guestCtaButtonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  guestCtaLogin: { fontSize: 13, color: '#6b7280', marginTop: 12 },
  guestCtaLoginAccent: { color: COLORS.primary, fontWeight: '700' },
  container: { flex: 1, backgroundColor: '#fff' },
  errorScreen: { flex: 1, backgroundColor: '#fff' },
  errorBackBtn: { position: 'absolute', left: 16, width: 40, padding: 4 },
  errorBackBtnText: { fontSize: 20, color: '#374151' },
  errorRetryBtn: { marginTop: 16, paddingVertical: 10, paddingHorizontal: 24, borderRadius: 999, backgroundColor: '#B5501B' },
  errorRetryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  errorText: { textAlign: 'center', marginTop: 60, color: '#6b7280', fontSize: 15 },

  // Hero
  heroContainer: { position: 'relative' },
  heroImage: { width: '100%', height: 420 },
  backBtn: {
    position: 'absolute', left: 16,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 22, width: 40, height: 40,
    alignItems: 'center', justifyContent: 'center',
  },
  backBtnText: { color: '#fff', fontSize: 20, lineHeight: 22 },
  heroActions: {
    position: 'absolute', right: 16,
    flexDirection: 'row', gap: 8,
  },
  actionBtn: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 22, width: 40, height: 40,
    alignItems: 'center', justifyContent: 'center',
  },
  actionBtnSaved: {
    backgroundColor: 'rgba(26,83,92,0.85)',
    borderColor: 'rgba(111,199,190,0.3)',
  },
  actionBtnLiked: {
    backgroundColor: 'rgba(230,57,70,0.85)',
    borderColor: 'rgba(255,150,160,0.3)',
  },
  likeBtn: {
    width: 'auto',
    paddingHorizontal: 10,
    flexDirection: 'row',
    gap: 5,
  },
  likeCountText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  actionIcon: { fontSize: 17 },
  heroContent: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: 20, paddingBottom: 24,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(181, 80, 27,0.85)',
    borderWidth: 1, borderColor: 'rgba(250,200,170,0.35)',
    borderRadius: 14,
    paddingVertical: 4, paddingHorizontal: 12, marginBottom: 10,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  privateBadge: { backgroundColor: 'rgba(0,0,0,0.55)' },
  privateBadgeText: { textTransform: 'none', letterSpacing: 0 },
  heroTitle: {
    fontSize: 26, fontWeight: '800', color: '#fff', marginBottom: 12,
    lineHeight: 32,
    ...textShadow(1, 0.4, 4),
  },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  authorAvatar: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: COLORS.accent,
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  authorAvatarImg: { width: 32, height: 32, borderRadius: 16 },
  authorAvatarInitial: { color: '#fff', fontSize: 13, fontWeight: '700' },
  authorName: {
    color: 'rgba(255,255,255,0.95)', fontSize: 14, fontWeight: '500',
    ...textShadow(1, 0.3, 2),
  },
  heroDate: {
    color: 'rgba(255,255,255,0.8)', fontSize: 13,
    ...textShadow(1, 0.3, 2),
  },

  // Body
  body: { padding: 20 },
  section: { marginBottom: 28 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 12 },
  placesEmpty: { padding: 16, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: '#d1d5db', alignItems: 'flex-start' },
  placesEmptyText: { fontSize: 13, color: '#6b7280', lineHeight: 18, marginBottom: 12 },
  placesEmptyButton: { backgroundColor: '#B5501B', borderRadius: 999, paddingVertical: 10, paddingHorizontal: 18 },
  placesEmptyButtonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  description: { fontSize: 14, color: '#374151', lineHeight: 22 },

  // Stats
  statsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10,
    marginBottom: 28,
  },
  statCard: {
    flex: 1, minWidth: '44%',
    backgroundColor: '#f8fafc', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  statIcon: { fontSize: 18, marginBottom: 4 },
  statLabel: { fontSize: 11, color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  statValue: { fontSize: 14, color: '#111827', fontWeight: '600', marginTop: 2 },
  statSubvalue: { fontSize: 12, color: '#6b7280', marginTop: 1 },

  // Day groups
  dayHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginTop: 20, marginBottom: 8,
  },
  dayHeaderDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary,
  },
  dayLabel: {
    fontSize: 11, fontWeight: '800', color: COLORS.primary,
    textTransform: 'uppercase', letterSpacing: 1,
  },
  dayLine: { flex: 1, height: 1, backgroundColor: '#e5e7eb' },

  // Comments
  loginPrompt: {
    color: COLORS.primary, fontSize: 14, marginBottom: 12,
    textDecorationLine: 'underline',
  },
  commentsMore: { alignItems: 'center', marginTop: 8 },
  commentsRetry: { color: '#B5501B', fontSize: 14, fontWeight: '700', marginBottom: 8 },
  noComments: { color: '#6b7280', fontSize: 14, marginBottom: 8 },
  commentForm: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  commentFormAvatar: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0, overflow: 'hidden',
  },
  commentFormRight: { flex: 1 },
  commentInput: {
    borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8,
    fontSize: 14, color: '#111827', minHeight: 40, maxHeight: 120,
  },
  commentFormActions: {
    flexDirection: 'row', justifyContent: 'flex-end',
    gap: 8, marginTop: 6,
  },
  commentCancel: { fontSize: 13, color: '#6b7280', paddingVertical: 6, paddingHorizontal: 10 },
  commentPostBtn: {
    backgroundColor: COLORS.primary, borderRadius: 8,
    paddingVertical: 6, paddingHorizontal: 14,
  },
  commentPostBtnDisabled: { opacity: 0.5 },
  commentPostBtnText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  commentCard: {
    flexDirection: 'row', gap: 10,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  commentCardHighlighted: {
    backgroundColor: COLORS.bgLight, marginHorizontal: -16, paddingHorizontal: 16,
  },
  commentAvatar: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0, overflow: 'hidden',
  },
  commentAvatarImg: { width: 34, height: 34, borderRadius: 17 },
  commentAvatarInitial: { color: '#fff', fontSize: 13, fontWeight: '700' },
  commentBody: { flex: 1 },
  commentHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  commentAuthor: { fontSize: 13, fontWeight: '600', color: '#111827' },
  commentTime: { fontSize: 12, color: '#6b7280', flex: 1 },
  commentDeleteBtn: { padding: 4 },
  commentDeleteText: { color: '#6b7280', fontSize: 12 },
  commentContent: { fontSize: 14, color: '#374151', lineHeight: 20 },
});
