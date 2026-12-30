import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import {
  PASSPORT_SHARE_MOMENT, RECAP_SOURCES, countryFlag, countryName, formatTimeAgo,
} from '@tobeatraveller/shared';
import { COLORS, TEXT, THEME } from '../utils/styles';

const COMMENT_TYPES = ['comment', 'comment_reply'];

const TYPE_ICON = {
  follow: 'person-outline', like: 'heart-outline', comment: 'chatbubble-outline', comment_reply: 'chatbubble-outline',
  referral_reward: 'gift-outline', badge_earned: 'ribbon-outline', country_stamp: 'earth-outline', recap_ready: 'calendar-outline',
  friend_stamp: 'earth-outline', trip_packing: 'checkbox-outline', maintenance_due: 'build-outline',
};

// One notification as a row, shared by the notifications screen and the news
// on the Home, so what each type says and where it leads stay in one place.
const NotificationRow = ({ notification: n, navigation }) => {
  const { t, i18n } = useTranslation();

  const handlePress = () => {
    if (n.type === 'follow') navigation.navigate('UserProfile', { id: n.actor?.id });
    // Opens the card of that badge or country ready to share: the moment they most want to show it off.
    else if (n.type === 'badge_earned') navigation.navigate('Passport', { userId: n.actor?.id, share: PASSPORT_SHARE_MOMENT, badge: n.badgeId });
    else if (n.type === 'country_stamp') navigation.navigate('Passport', { userId: n.actor?.id, share: PASSPORT_SHARE_MOMENT, country: n.countryCode });
    else if (n.type === 'friend_stamp') navigation.navigate('Passport', { userId: n.actor?.id });
    else if (n.type === 'recap_ready') navigation.navigate('Recap', { from: RECAP_SOURCES.NOTIFICATION });
    else if (n.type === 'referral_reward') navigation.navigate('Referral');
    else if (n.type === 'maintenance_due') navigation.navigate('Vehicle');
    else if (n.itinerary?.id) {
      navigation.navigate('Itinerary', {
        id: n.itinerary.id,
        commentId: COMMENT_TYPES.includes(n.type) ? n.commentId : undefined,
      });
    }
  };


  return (
            <TouchableOpacity
              style={[styles.item, !n.isRead && styles.itemUnread]}
              onPress={handlePress}
              activeOpacity={0.8}
            >
              <View style={styles.avatarWrap}>
                <Image
                  source={{ uri: n.actor?.avatarUrl }}
                  style={styles.avatar}
                  onError={() => {}}
                />
                <View style={styles.typeIcon}>
                  <Ionicons name={TYPE_ICON[n.type] ?? 'notifications-outline'} size={14} color={COLORS.accent} />
                </View>
              </View>
              <View style={styles.body}>
                <Text style={styles.text} numberOfLines={2}>
                  {n.type === 'badge_earned' ? (
                    <Text>{t('notifications.badgeEarned')}<Text style={styles.bold}>{t(`badges.${n.badgeId}.name`)}</Text></Text>
                  ) : n.type === 'recap_ready' ? (
                    <Text>{t('notifications.recapReady')}<Text style={styles.bold}>{t('notifications.recapReadyCta')}</Text></Text>
                  ) : n.type === 'maintenance_due' ? (
                    <Text>{t('notifications.maintenanceDue')}</Text>
                  ) : n.type === 'trip_packing' ? (
                    <Text><Text style={styles.bold}>{n.itinerary?.title}</Text>{t('notifications.tripPacking')}</Text>
                  ) : n.type === 'country_stamp' ? (
                    <Text>{t('notifications.countryStamp')}<Text style={styles.bold}>{countryFlag(n.countryCode)} {countryName(n.countryCode, i18n.language)}</Text></Text>
                  ) : (
                    <>
                      <Text style={styles.bold}>@{n.actor?.username}</Text>
                      {n.count > 1 && t('notifications.andOthers', { count: n.count - 1 })}
                      {n.type === 'follow' && t(`notifications.startedFollowing${n.count > 1 ? 'Plural' : ''}`)}
                      {n.type === 'like' && <Text>{t(`notifications.liked${n.count > 1 ? 'Plural' : ''}`)}<Text style={styles.italic}>{n.itinerary?.title}</Text></Text>}
                      {n.type === 'comment' && <Text>{t(`notifications.commented${n.count > 1 ? 'Plural' : ''}`)}<Text style={styles.italic}>{n.itinerary?.title}</Text></Text>}
                      {n.type === 'comment_reply' && <Text>{t(`notifications.repliedToYou${n.count > 1 ? 'Plural' : ''}`)}<Text style={styles.italic}>{n.itinerary?.title}</Text></Text>}
                      {n.type === 'referral_reward' && <Text> {t('notifications.referralRewardMiddle')} {t('notifications.referralRewardSuffix')}</Text>}
                      {n.type === 'friend_stamp' && (n.countryCode
                        ? <Text>{t(`notifications.friendAddedCountry${n.count > 1 ? 'Plural' : ''}`)}<Text style={styles.bold}>{countryFlag(n.countryCode)} {countryName(n.countryCode, i18n.language)}</Text></Text>
                        : <Text>{t(`notifications.friendEarnedBadge${n.count > 1 ? 'Plural' : ''}`)}<Text style={styles.bold}>{t(`badges.${n.badgeId}.name`)}</Text></Text>)}
                    </>
                  )}
                </Text>
                <Text style={styles.time}>{n.lastActivityAt ? formatTimeAgo(t, n.lastActivityAt) : n.postedAgo}</Text>
              </View>
              {!n.isRead && <View style={styles.dot} />}
            </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 12, gap: 12,
    borderBottomWidth: 1, borderBottomColor: THEME.line,
  },
  itemUnread: { backgroundColor: THEME.accentLight, marginHorizontal: -16, paddingHorizontal: 16 },

  avatarWrap: { position: 'relative', flexShrink: 0 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: THEME.line },
  typeIcon: {
    position: 'absolute', bottom: -2, right: -2,
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: THEME.surface, alignItems: 'center', justifyContent: 'center',
  },

  body: { flex: 1 },
  text: { fontSize: TEXT.small, color: THEME.paragraph, lineHeight: 19 },
  bold: { fontWeight: '700', color: THEME.text },
  italic: { color: THEME.secondary },
  time: { fontSize: TEXT.label, color: THEME.secondary, marginTop: 2 },

  dot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: COLORS.accent, flexShrink: 0,
  },
});

export default NotificationRow;
