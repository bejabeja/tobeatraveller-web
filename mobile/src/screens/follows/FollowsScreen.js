import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  FlatList, Image, StyleSheet,
  Text, TouchableOpacity, View,
} from 'react-native';
import { showAlert } from '../../utils/alert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  followUser, getAllFollowers, getAllFollowing, unfollowUser,
  selectIsAuthenticated, selectMe, selectAuthUser, setUserInfo, ANALYTICS_EVENTS,
} from '@tobeatraveller/shared';
import { cardInnerActions } from '../../utils/accessibility';
import { trackEvent } from '../../utils/analytics';
import { UserRowSkeleton } from '../../components/Skeleton';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

// type: 'followers' | 'following'
const FollowsScreen = ({ route, navigation }) => {
  const { t } = useTranslation();
  const { userId, type } = route.params;
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  // A list that could not be read is not an empty one: "nobody follows you" would be false.
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const retryLoad = () => {
    setLoadFailed(false);
    setLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigation.replace('Tabs', { screen: 'Profile' });
      return;
    }
    (async () => {
      try {
        const data = type === 'followers'
          ? await getAllFollowers(userId)
          : await getAllFollowing(userId);
        setUsers(data ?? []);
      } catch {
        setLoadFailed(true);
      }
      finally { setLoading(false); }
    })();
  }, [userId, type, isAuthenticated, loadAttempt]);

  if (!isAuthenticated) return null;

  const title = type === 'followers' ? t('followers.title') : t('profile.following');

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.handle} />
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.closeBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.close')}
        >
          <Ionicons name="close" size={18} color={THEME.secondary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
          {Array.from({ length: 8 }, (_, i) => <UserRowSkeleton key={i} />)}
        </View>
      ) : loadFailed ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{t('errors.somethingWrong')}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={retryLoad} accessibilityRole="button">
            <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={item => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={36} color={THEME.secondary} />
              <Text style={styles.emptyText}>
                {type === 'followers' ? t('followers.noFollowers') : t('followers.notFollowingAnyone')}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <UserRow
              user={item}
              me={me}
              dispatch={dispatch}
              onPress={() => navigation.navigate('UserProfile', { id: item.id })}
            />
          )}
        />
      )}
    </View>
  );
};

const UserRow = ({ user, me, dispatch, onPress }) => {
  const { t } = useTranslation();
  const isMe = me && String(me.id) === String(user.id);
  const [following, setFollowing] = useState(
    !!me?.followingListIds?.some(f => String(f.id) === String(user.id))
  );
  const [loading, setLoading] = useState(false);

  const handleFollow = async () => {
    setLoading(true);
    try {
      if (following) await unfollowUser(user.id);
      else {
        await followUser(user.id);
        trackEvent(ANALYTICS_EVENTS.USER_FOLLOWED);
      }
      setFollowing(f => !f);
      if (me?.id) dispatch(setUserInfo(me.id));
    } catch {
      showAlert(t('errors.somethingWrong'), t('followers.couldNotUpdate'));
    }
    finally { setLoading(false); }
  };

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      {...cardInnerActions([!isMe && {
        name: 'follow', label: following ? t('followers.unfollow') : t('followers.follow'), onPress: handleFollow,
      }])}
    >
      {/* Avatar */}
      {user.avatarUrl ? (
        <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarFallback]}>
          <Text style={styles.avatarInitial}>
            {user.username?.charAt(0).toUpperCase() || '?'}
          </Text>
        </View>
      )}

      {/* Info */}
      <View style={styles.userInfo}>
        {user.name ? <Text style={styles.userName}>{user.name}</Text> : null}
        <Text style={styles.userHandle}>@{user.username}</Text>
        {user.totalItineraries > 0 && (
          <Text style={styles.userTrips}>{t('followers.trips', { count: user.totalItineraries })}</Text>
        )}
      </View>

      {/* Follow button */}
      {!isMe && (
        <TouchableOpacity
          style={[styles.followBtn, following && styles.followBtnActive, loading && styles.btnDisabled]}
          onPress={handleFollow}
          disabled={loading}
        >
          <Text style={[styles.followBtnText, following && styles.followBtnTextActive]}>
            {loading ? '…' : following ? t('followers.following') : t('followers.follow')}
          </Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.page },

  handle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: THEME.control,
    alignSelf: 'center', marginTop: 10, marginBottom: 4,
  },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14,
    backgroundColor: THEME.page,
  },
  closeBtn: {
    width: TOUCH_SIZE, height: TOUCH_SIZE, marginRight: -10,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },

  list: { paddingHorizontal: 16, paddingTop: 8 },

  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: THEME.line,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, marginRight: 12 },
  avatarFallback: { backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: '#fff', fontSize: TEXT.subsection, fontWeight: '700' },

  userInfo: { flex: 1 },
  userName: { fontSize: TEXT.small, fontWeight: '700', color: THEME.text },
  userHandle: { fontSize: TEXT.small, color: THEME.secondary, marginTop: 1 },
  userTrips: { fontSize: TEXT.label, color: THEME.secondary, marginTop: 1 },

  followBtn: {
    borderWidth: 1.5, borderColor: COLORS.accent, borderRadius: RADIUS.control,
    minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 16,
  },
  followBtnActive: { backgroundColor: THEME.surface, borderColor: THEME.control },
  btnDisabled: { opacity: 0.5 },
  followBtnText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },
  followBtnTextActive: { color: THEME.secondary },

  empty: { alignItems: 'center', paddingTop: 60 },
  emptyText: { fontSize: TEXT.body, color: THEME.secondary },
  retryBtn: { marginTop: 12, paddingVertical: 10, paddingHorizontal: 24 },
  retryBtnText: { color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small },
});

export default FollowsScreen;
