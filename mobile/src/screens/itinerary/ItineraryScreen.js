import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  Alert, findNodeHandle, Image, KeyboardAvoidingView, Platform, ScrollView, Share,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ItineraryDetailSkeleton } from '../../components/Skeleton';
import PublishedNotice from '../../components/PublishedNotice';
import AppButton from '../../components/AppButton';
import VehicleTypeIcon from '../../components/VehicleTypeIcon';
import TripPhoto from '../../components/TripPhoto';
import CoverCredit from '../../components/CoverCredit';
import { SIGN_IN_REASONS, useSignInPrompt } from '../../components/SignInPrompt';
import TripListsSection from '../../components/TripListsSection';
import ReportModal from '../../components/ReportModal';
import { WEB_URL } from '../../utils/config';
import {
  addComment, checkIsFavorite, checkIsLiked, deleteComment,
  deleteItinerary, getCommentsPage, COMMENTS_PAGE_SIZE, nextCommentsOffset, withCommentsPage, withPostedComment,
  getItineraryById, getItineraryRoads, getUserById, isNotFoundError, removeFavorite, setItineraryVisibility, toggleLike, userFacingError,
  selectAuthUser, selectIsAuthenticated, selectMe, MAX_COMMENT_LENGTH, updateCommentsCount, setUserInfo, setUserInfoItineraries,
  COMMENT_HIGHLIGHT_DURATION_MS, formatTimeAgo, formatTripDates, showsTripDates, tripCategoryLabelKey, ANALYTICS_EVENTS, TRIP_SHARE_METHODS, TRIP_SHARE_SOURCES,
  placeName,
} from '@tobeatraveller/shared';
import { trackEvent } from '../../utils/analytics';
import { EDIT_FOCUS_PLACES } from './editFocus';
import ItineraryMap, { isOnMap } from './ItineraryMap';
import { styles } from './itineraryScreenStyles';
import SaveTripBar from './SaveTripBar';
import TripDays from './TripDays';
import TripDescription from './TripDescription';
import TripSummary from './TripSummary';
import { COLORS, THEME } from '../../utils/styles';


// "Other" says nothing about the trip, so it gets no badge.
const OTHER_CATEGORY_KEY = 'tripCategories.other';
const COMMENT_ACTION_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

const ItineraryScreen = ({ route, navigation }) => {
  const { id, commentId: targetCommentId } = route.params;
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const promptSignIn = useSignInPrompt();
  const me = useSelector(selectMe);
  // From the session, known from the start: their profile (me) comes later, or not at all.
  const myId = useSelector(selectAuthUser)?.id;

  const insets = useSafeAreaInsets();

  const [itinerary, setItinerary] = useState(null);
  const [roads, setRoads] = useState(null);
  const [author, setAuthor] = useState(null);
  const [loading, setLoading] = useState(true);
  // A trip that could not be read is not a trip that does not exist: the first can be tried again.
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [isLikeToggling, setIsLikeToggling] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentsFailed, setCommentsFailed] = useState(false);
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [loadMoreCommentsFailed, setLoadMoreCommentsFailed] = useState(false);
  const hasMoreComments = comments.length < commentsTotal;
  const [commentText, setCommentText] = useState('');
  const [reportTarget, setReportTarget] = useState(null);
  const [reportedCommentIds, setReportedCommentIds] = useState(() => new Set());
  const [submitting, setSubmitting] = useState(false);
  const [highlightedCommentId, setHighlightedCommentId] = useState(null);
  const scrollViewRef = useRef(null);
  const commentNodesRef = useRef({});
  const handledCommentIdRef = useRef(null);

  const retryLoad = () => {
    setLoadFailed(false);
    setLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  };

  useEffect(() => {
    (async () => {
      try {
        const data = await getItineraryById(id);
        setItinerary(data);
        setLikesCount(data?.likesCount ?? 0);
        if (data?.userId) {
          const user = await getUserById(data.userId);
          setAuthor(user);
        }
      } catch (error) {
        setLoadFailed(!isNotFoundError(error));
      }
      finally { setLoading(false); }
    })();
  }, [id, loadAttempt]);

  // Without them the map only shows the stops.
  const places = itinerary?.places;
  useEffect(() => {
    // The ones of before an edit go to stops that may not be there.
    setRoads(null);
    if (Platform.OS === 'web' || !places || places.length < 2) return undefined;
    let isCancelled = false;
    getItineraryRoads(id)
      .catch(() => null)
      .then((found) => { if (!isCancelled) setRoads(found); });
    return () => { isCancelled = true; };
  }, [id, places]);

  // Back from editing it, the trip is asked for again: it showed what it was before the edit, places included.
  const focusedBefore = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!focusedBefore.current) {
      focusedBefore.current = true;
      return;
    }
    getItineraryById(id).then(setItinerary).catch(() => {});
  }, [id]));

  const syncCommentsCount = (count) => {
    setCommentsTotal(count);
    dispatch(updateCommentsCount(itinerary.id, count));
  };

  const loadComments = () => {
    setCommentsFailed(false);
    setLoadMoreCommentsFailed(false);
    getCommentsPage(itinerary.id, { limit: COMMENTS_PAGE_SIZE })
      .then((page) => { setComments(page.comments); syncCommentsCount(page.totalCount); })
      .catch(() => setCommentsFailed(true));
  };

  // From where the list ends, not from a page number: a comment added or deleted meanwhile
  // would otherwise make one skipped or shown twice.
  const loadMoreComments = () => {
    setLoadingMoreComments(true);
    setLoadMoreCommentsFailed(false);
    getCommentsPage(itinerary.id, { limit: COMMENTS_PAGE_SIZE, offset: nextCommentsOffset(comments) })
      .then((page) => {
        // An empty page is the end, whatever the total says: asking again would never end.
        if (page.comments.length === 0) {
          setCommentsTotal(comments.length);
          return;
        }
        setComments((prev) => withCommentsPage(prev, page.comments));
        syncCommentsCount(page.totalCount);
      })
      .catch(() => setLoadMoreCommentsFailed(true))
      .finally(() => setLoadingMoreComments(false));
  };

  // The comment a link points to may be on a page not loaded yet.
  useEffect(() => {
    if (!targetCommentId || comments.some((comment) => comment.id === targetCommentId)) return;
    if (hasMoreComments && !loadingMoreComments && !loadMoreCommentsFailed) loadMoreComments();
  }, [targetCommentId, comments, hasMoreComments, loadingMoreComments, loadMoreCommentsFailed]);

  useEffect(() => {
    if (!itinerary?.id) return;
    loadComments();
    if (isAuthenticated) {
      checkIsFavorite(itinerary.id).then(setIsFavorite).catch(() => {});
      checkIsLiked(itinerary.id).then(d => { setIsLiked(d.isLiked); setLikesCount(d.likesCount); }).catch(() => {});
    }
  }, [itinerary?.id, isAuthenticated]);

  useEffect(() => {
    // findNodeHandle does not exist on the web build, where it crashed the whole screen.
    if (Platform.OS === 'web' || !targetCommentId || handledCommentIdRef.current === targetCommentId || comments.length === 0) return;
    const commentNode = commentNodesRef.current[targetCommentId];
    const scrollNode = findNodeHandle(scrollViewRef.current);
    if (!commentNode || !scrollNode) return;
    commentNode.measureLayout(
      scrollNode,
      (x, y) => {
        handledCommentIdRef.current = targetCommentId;
        scrollViewRef.current?.scrollTo({ y: Math.max(y - 24, 0), animated: true });
        setHighlightedCommentId(targetCommentId);
        setTimeout(() => setHighlightedCommentId(null), COMMENT_HIGHLIGHT_DURATION_MS);
      },
      () => {}
    );
  }, [targetCommentId, comments]);

  if (loading) return <ScrollView showsVerticalScrollIndicator={false} style={styles.container}><ItineraryDetailSkeleton /></ScrollView>;
  if (!itinerary) return (
    <View style={styles.errorScreen}>
      <TouchableOpacity
        style={[styles.errorBackBtn, { top: insets.top + 12 }]}
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
      >
        <Ionicons name="chevron-back" size={24} color={THEME.text} />
      </TouchableOpacity>
      <Text style={styles.errorText}>{t(loadFailed ? 'errors.itineraryLoad' : 'itinerary.itineraryNotFound')}</Text>
      {loadFailed && (
        <AppButton style={styles.errorRetryBtn} label={t('common.retry')} onPress={retryLoad} />
      )}
    </View>
  );

  const isMyItinerary = myId === itinerary.userId;
  const justPublished = isMyItinerary && Boolean(route.params.justPublished);
  const editRoute = itinerary.source === 'experience' ? 'EditExperience' : 'EditItinerary';
  // Asked for once: dropped from the params so coming back to the screen does not show it again.
  const dismissPublishedNotice = () => navigation.setParams({ justPublished: undefined });
  const hasPlaces = Boolean(itinerary.places?.length);
  // An experience has its own editor, made of steps, with no places part to scroll to.
  const addPlaces = () => navigation.navigate(editRoute, editRoute === 'EditItinerary'
    ? { id: itinerary.id, focus: EDIT_FOCUS_PLACES }
    : { id: itinerary.id });

  const publishTrip = async () => {
    setIsPublishing(true);
    try {
      await setItineraryVisibility(itinerary.id, true);
      setItinerary((current) => ({ ...current, isPublic: true }));
      // The profile keeps its own list of the person's trips, as creating or editing one does.
      if (myId) dispatch(setUserInfo(myId));
      dispatch(setUserInfoItineraries());
    } catch (error) {
      Alert.alert(t('errors.somethingWrong'), userFacingError(t, error, t('itinerary.publishFailed')));
    } finally {
      setIsPublishing(false);
    }
  };

  const handleShare = async (source) => {
    const url = `${WEB_URL}/itinerary/${itinerary.id}`;
    try {
      const result = await Share.share({ message: `${itinerary.title} - ${url}`, url, title: itinerary.title });
      if (result.action === Share.sharedAction) {
        trackEvent(ANALYTICS_EVENTS.TRIP_SHARED, { source, method: TRIP_SHARE_METHODS.NATIVE });
      }
    } catch {}
  };

  const removeFromSaved = async () => {
    setIsFavorite(false);
    try {
      await removeFavorite(itinerary.id);
    } catch {
      setIsFavorite(true);
      Alert.alert(t('errors.somethingWrong'), t('itinerary.errorFavorite'));
    }
  };

  const handleLike = async () => {
    if (!isAuthenticated) { promptSignIn(SIGN_IN_REASONS.LIKE); return; }
    if (isLikeToggling) return;
    const prev = isLiked;
    setIsLiked(!prev);
    setLikesCount(c => prev ? c - 1 : c + 1);
    setIsLikeToggling(true);
    try {
      const data = await toggleLike(itinerary.id);
      if (data.isLiked) trackEvent(ANALYTICS_EVENTS.TRIP_LIKED);
      setIsLiked(data.isLiked);
      setLikesCount(data.likesCount);
    } catch {
      setIsLiked(prev);
      setLikesCount(c => prev ? c + 1 : c - 1);
      Alert.alert(t('errors.somethingWrong'), t('itinerary.errorLike'));
    } finally {
      setIsLikeToggling(false);
    }
  };

  const openOwnerActions = () => {
    Alert.alert(itinerary.title, undefined, [
      {
        text: t('common.edit'),
        onPress: () => navigation.navigate(itinerary.source === 'experience' ? 'EditExperience' : 'EditItinerary', { id: itinerary.id }),
      },
      { text: t('common.delete'), style: 'destructive', onPress: handleDelete },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  // What someone can do with a trip that is not theirs, behind "⋯" like the owner's actions.
  const openVisitorActions = () => {
    Alert.alert(itinerary.title, undefined, [
      // Trips saved before saving one made it their own.
      ...(isFavorite ? [{ text: t('itinerary.unsaveTrip'), onPress: removeFromSaved }] : []),
      { text: t('report.button'), onPress: () => setReportTarget({ targetType: 'itinerary', targetId: itinerary.id }) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const handleDelete = () => {
    Alert.alert(
      t('itinerary.deleteAlert'),
      t('itinerary.deleteAlertDesc'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'), style: 'destructive',
          onPress: async () => {
            try {
              await deleteItinerary(itinerary.id);
              if (myId) dispatch(setUserInfo(myId));
              dispatch(setUserInfoItineraries());
              navigation.goBack();
            } catch {
              Alert.alert(t('errors.somethingWrong'), t('itinerary.errorDelete'));
            }
          },
        },
      ],
    );
  };

  const handleAddComment = async () => {
    if (!commentText.trim() || submitting) return;
    setSubmitting(true);
    try {
      const created = await addComment(itinerary.id, commentText.trim());
      trackEvent(ANALYTICS_EVENTS.COMMENT_POSTED);
      setComments(prev => withPostedComment(prev, created));
      syncCommentsCount(commentsTotal + 1);
      setCommentText('');
    } catch {
      Alert.alert(t('errors.somethingWrong'), t('comments.couldNotPost'));
    } finally { setSubmitting(false); }
  };

  const handleDeleteComment = (commentId) => {
    Alert.alert(t('itinerary.deleteCommentAlert'), t('itinerary.deleteCommentDesc'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'), style: 'destructive',
        onPress: async () => {
          try {
            await deleteComment(commentId);
            setComments(prev => prev.filter(c => c.id !== commentId));
            syncCommentsCount(Math.max(commentsTotal - 1, 0));
          } catch {
            Alert.alert(t('errors.somethingWrong'), t('comments.couldNotDelete'));
          }
        },
      },
    ]);
  };

  const categoryKey = tripCategoryLabelKey(itinerary?.category);

  // The comment box is at the very end of a long page: the keyboard must not cover it.
  return (
    <KeyboardAvoidingView style={styles.keyboardAvoider} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView ref={scrollViewRef} style={styles.container} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      {/* Hero */}
      <View style={styles.heroContainer}>
        <TripPhoto uri={itinerary.photoUrl} style={styles.heroImage} />
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.6)', 'rgba(0,0,0,0.92)']}
          locations={[0.3, 0.65, 1]}
          style={StyleSheet.absoluteFill}
        />

        <TouchableOpacity
          style={[styles.backBtn, { top: insets.top + 12 }]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="arrow-back" size={20} color={THEME.text} />
        </TouchableOpacity>

        <View style={[styles.heroActions, { top: insets.top + 12 }]}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.likeBtn]}
            onPress={handleLike}
            accessibilityRole="button"
            accessibilityLabel={t('itinerary.like')}
            accessibilityState={{ selected: isLiked }}
          >
            <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={18} color={isLiked ? COLORS.primary : THEME.text} />
            <Text style={styles.likeCountText}>{likesCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => handleShare(TRIP_SHARE_SOURCES.TRIP_PAGE)} accessibilityRole="button" accessibilityLabel={t('itinerary.shareTrip')}>
            <Ionicons name="share-social-outline" size={18} color={THEME.text} />
          </TouchableOpacity>
          {isMyItinerary && (
            // Edit and delete behind "⋯": delete isn't one slip from "like".
            <TouchableOpacity style={styles.actionBtn} onPress={openOwnerActions} accessibilityRole="button" accessibilityLabel={t('common.moreOptions')}>
              <Ionicons name="ellipsis-horizontal" size={18} color={THEME.text} />
            </TouchableOpacity>
          )}
          {!isMyItinerary && isAuthenticated && (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={openVisitorActions}
              accessibilityRole="button"
              accessibilityLabel={t('common.moreOptions')}
            >
              <Ionicons name="ellipsis-horizontal" size={18} color={THEME.text} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.heroContent}>
          {itinerary.vehicleType && (
            <View style={styles.badge}>
              <VehicleTypeIcon type={itinerary.vehicleType} size={16} color="#fff" />
              <Text style={styles.badgeText}>{t(`vehicle.types.${itinerary.vehicleType}`)}</Text>
            </View>
          )}
          {categoryKey && categoryKey !== OTHER_CATEGORY_KEY && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t(categoryKey)}</Text>
            </View>
          )}
          {isMyItinerary && itinerary.isPublic === false && (
            <View style={[styles.badge, styles.privateBadge]}>
              <Ionicons name="lock-closed-outline" size={13} color="#fff" />
              <Text style={styles.badgeText}>{t('itinerary.privateOwnerBadge')}</Text>
            </View>
          )}
          <Text style={styles.heroTitle}>{itinerary.title}</Text>
          <View style={styles.heroMeta}>
            <TouchableOpacity
              style={styles.authorRow}
              onPress={() => !isMyItinerary && navigation.navigate('UserProfile', { id: author?.id })}
              activeOpacity={isMyItinerary ? 1 : 0.7}
            >
              <View style={styles.authorAvatar}>
                {author?.avatarUrl
                  ? <Image source={{ uri: author.avatarUrl }} style={styles.authorAvatarImg} />
                  : <Text style={styles.authorAvatarInitial}>{author?.username?.charAt(0).toUpperCase()}</Text>
                }
              </View>
              {author?.username && <Text style={styles.authorName}>@{author.username}</Text>}
            </TouchableOpacity>
            {showsTripDates(itinerary, author, isMyItinerary) && (
              <View style={styles.heroFact}>
                <Ionicons name="calendar-outline" size={14} color="#fff" />
                <Text style={styles.heroFactText}>{formatTripDates(itinerary.startDate, itinerary.endDate, i18n.language)}</Text>
              </View>
            )}
            {!!itinerary.location?.name && (
              <View style={styles.heroFact}>
                <Ionicons name="location-outline" size={14} color="#fff" />
                <Text style={styles.heroFactText}>{placeName(itinerary.location)}</Text>
              </View>
            )}
          </View>
          <CoverCredit credit={itinerary.photoCredit} />
        </View>
      </View>

      <View style={styles.body}>
        {justPublished && (
          <PublishedNotice
            isPublic={itinerary.isPublic !== false}
            hasPlaces={hasPlaces}
            isPublishing={isPublishing}
            onShare={() => handleShare(TRIP_SHARE_SOURCES.PUBLISHED_PROMPT)}
            onPublish={publishTrip}
            onAddPlaces={addPlaces}
            onDismiss={dismissPublishedNotice}
          />
        )}

        <TripSummary itinerary={itinerary} />

        {!!itinerary.description && <TripDescription text={itinerary.description} />}

        {isMyItinerary && !hasPlaces && !justPublished && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('itinerary.noPlacesYet')}</Text>
            <Text style={styles.placesEmptyText}>{t('itinerary.noPlacesYetText')}</Text>
            <AppButton label={t('itinerary.addPlaces')} onPress={addPlaces} />
          </View>
        )}

        {/* Map: native only */}
        {Platform.OS !== 'web' && itinerary.places?.some(isOnMap) && (
          <ItineraryMap places={itinerary.places} roads={roads} t={t} />
        )}

        {hasPlaces && <TripDays places={itinerary.places} onChangeStop={isMyItinerary ? addPlaces : undefined} />}

        {isMyItinerary && <TripListsSection itineraryId={itinerary.id} navigation={navigation} />}

        {/* Comments */}
        <View style={styles.card}>
          <Text style={styles.cardTitle} accessibilityRole="header">{t('comments.title')} ({commentsTotal})</Text>

          {isAuthenticated && (
            <View style={styles.commentForm}>
              <View style={styles.commentFormAvatar}>
                {me?.avatarUrl
                  ? <Image source={{ uri: me.avatarUrl }} style={styles.commentAvatarImg} />
                  : <Text style={styles.commentAvatarInitial}>{me?.username?.charAt(0).toUpperCase()}</Text>
                }
              </View>
              <View style={styles.commentFormRight}>
                <TextInput
                  style={styles.commentInput}
                  placeholder={t('comments.addComment')}
                  placeholderTextColor={THEME.secondary}
                  value={commentText}
                  onChangeText={setCommentText}
                  multiline
                  maxLength={MAX_COMMENT_LENGTH}
                />
                {commentText.trim() !== '' && (
                  <View style={styles.commentFormActions}>
                    <TouchableOpacity onPress={() => setCommentText('')}>
                      <Text style={styles.commentCancel}>{t('comments.cancel')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.commentPostBtn, submitting && styles.commentPostBtnDisabled]}
                      onPress={handleAddComment}
                      disabled={submitting}
                    >
                      <Text style={styles.commentPostBtnText}>{submitting ? t('comments.posting') : t('comments.post')}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          )}

          {!isAuthenticated && (
            <TouchableOpacity onPress={() => promptSignIn(SIGN_IN_REASONS.COMMENT)}>
              <Text style={styles.loginPrompt}>{t('comments.loginToLeave')}</Text>
            </TouchableOpacity>
          )}

          {commentsFailed && comments.length === 0 && (
            <View accessibilityRole="alert">
              <Text style={styles.noComments}>{t('comments.loadFailed')}</Text>
              <TouchableOpacity onPress={loadComments} accessibilityRole="button">
                <Text style={styles.commentsRetry}>{t('common.retry')}</Text>
              </TouchableOpacity>
            </View>
          )}

          {!commentsFailed && comments.length === 0 && isAuthenticated && (
            <Text style={styles.noComments}>{t('comments.beFirst')}</Text>
          )}

          {comments.map((comment) => (
            <View
              key={comment.id}
              ref={(node) => {
                if (node) commentNodesRef.current[comment.id] = node;
                else delete commentNodesRef.current[comment.id];
              }}
              style={[styles.commentCard, highlightedCommentId === comment.id && styles.commentCardHighlighted]}
            >
              <View style={styles.commentAvatar}>
                {comment.user?.avatarUrl
                  ? <Image source={{ uri: comment.user.avatarUrl }} style={styles.commentAvatarImg} />
                  : <Text style={styles.commentAvatarInitial}>{comment.user?.username?.charAt(0).toUpperCase()}</Text>
                }
              </View>
              <View style={styles.commentBody}>
                <View style={styles.commentHeader}>
                  <Text style={styles.commentAuthor}>@{comment.user?.username}</Text>
                  {(comment.createdAt || comment.postedAgo) && (
                    <Text style={styles.commentTime}>{comment.createdAt ? formatTimeAgo(t, comment.createdAt) : comment.postedAgo}</Text>
                  )}
                  {(myId === comment.user?.id || myId === itinerary.userId) && (
                    <TouchableOpacity
                      onPress={() => handleDeleteComment(comment.id)}
                      style={styles.commentDeleteBtn}
                      hitSlop={COMMENT_ACTION_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={t('common.delete')}
                    >
                      <Ionicons name="trash-outline" size={16} color={THEME.secondary} />
                    </TouchableOpacity>
                  )}
                  {isAuthenticated && myId !== comment.user?.id && (
                    reportedCommentIds.has(comment.id) ? (
                      <Text style={styles.commentTime}>{t('report.reported')}</Text>
                    ) : (
                      <TouchableOpacity
                        onPress={() => setReportTarget({ targetType: 'comment', targetId: comment.id })}
                        style={styles.commentDeleteBtn}
                        hitSlop={COMMENT_ACTION_HIT_SLOP}
                        accessibilityRole="button"
                        accessibilityLabel={t('report.button')}
                      >
                        <Ionicons name="flag-outline" size={16} color={THEME.secondary} />
                      </TouchableOpacity>
                    )
                  )}
                </View>
                <Text style={styles.commentContent}>{comment.content}</Text>
              </View>
            </View>
          ))}

          {hasMoreComments && (
            <View style={styles.commentsMore}>
              {loadMoreCommentsFailed && <Text style={styles.noComments} accessibilityRole="alert">{t('comments.loadFailed')}</Text>}
              <TouchableOpacity onPress={loadMoreComments} disabled={loadingMoreComments} accessibilityRole="button">
                <Text style={styles.commentsRetry}>
                  {loadMoreCommentsFailed ? t('common.retry') : loadingMoreComments ? t('common.loading') : t('common.loadMore')}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
      {!isAuthenticated && (
        <View style={styles.guestCta}>
          <Text style={styles.guestCtaTitle}>{t('guestPrompt.tripCtaTitle')}</Text>
          <Text style={styles.guestCtaText}>{t('guestPrompt.tripCtaText')}</Text>
          <AppButton kind="outline" label={t('nav.createAccountBtn')} onPress={() => navigation.navigate('Register')} />
          <TouchableOpacity onPress={() => navigation.navigate('Login')} accessibilityRole="button">
            <Text style={styles.guestCtaLogin}>{t('profile.alreadyHaveAccount')} <Text style={styles.guestCtaLoginAccent}>{t('auth.signInLink')}</Text></Text>
          </TouchableOpacity>
        </View>
      )}
      {reportTarget && (
        <ReportModal
          {...reportTarget}
          onClose={() => setReportTarget(null)}
          onSent={(targetId) => setReportedCommentIds(previous => new Set(previous).add(targetId))}
        />
      )}
    </ScrollView>
    {!isMyItinerary && <SaveTripBar itinerary={itinerary} navigation={navigation} />}
    </KeyboardAvoidingView>
  );
};

export default ItineraryScreen;
