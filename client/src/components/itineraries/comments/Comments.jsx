import toast from "react-hot-toast";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { IoChatbubbleOutline, IoFlagOutline, IoTrashOutline } from "react-icons/io5";
import { Link, useLocation } from "react-router-dom";
import {
  COMMENT_HIGHLIGHT_DURATION_MS, COMMENTS_PAGE_SIZE, formatTimeAgo, MAX_COMMENT_LENGTH, nextCommentsOffset, updateCommentsCount, withCommentsPage,
  withPostedComment,
} from "@tobeatraveller/shared";
import {
  addComment,
  deleteComment,
  getCommentsPage,
} from "../../../services/comments";
import { selectAuthUser } from "../../../store/auth/authSelectors";
import { returnToState } from "../../../utils/returnTo";
import { generateAvatar } from "../../../utils/constants/constants";
import EmptyState from "../../emptyState/EmptyState";
import LoadError from "../../loadError/LoadError";
import LoadingButton from "../../LoadingButton";
import Modal from "../../modal/Modal";
import ReportModal from "../../report/ReportModal";
import TripActionsMenu from "../TripActionsMenu";
import { trackEvent } from "../../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../../utils/analyticsEvents";
import "./Comments.scss";

// The comments of a trip and the field to write one. `header` gives what goes on top, from how many there are.
const Comments = ({ itineraryId, itineraryOwnerId, isAuthenticated, header }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const [comments, setComments] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const fieldRef = useRef(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [commentToDelete, setCommentToDelete] = useState(null);
  const [commentToReport, setCommentToReport] = useState(null);
  const [reportedCommentIds, setReportedCommentIds] = useState(() => new Set());
  const [highlightedCommentId, setHighlightedCommentId] = useState(null);
  const handledCommentHashRef = useRef(null);
  const currentItineraryIdRef = useRef(itineraryId);

  const dispatch = useDispatch();
  const authUser = useSelector(selectAuthUser);

  const hasMore = comments.length < totalCount;

  const syncCount = (count) => {
    setTotalCount(count);
    dispatch(updateCommentsCount(itineraryId, count));
  };

  // A reply for a trip the page has since left must not end up in the list of the new one.
  const fetchComments = async () => {
    const requestedItineraryId = itineraryId;
    try {
      const page = await getCommentsPage(requestedItineraryId, { limit: COMMENTS_PAGE_SIZE });
      if (currentItineraryIdRef.current !== requestedItineraryId) return;
      setComments(page.comments);
      setHasLoaded(true);
      setLoadFailed(false);
      setLoadMoreFailed(false);
      syncCount(page.totalCount);
    } catch (error) {
      if (currentItineraryIdRef.current !== requestedItineraryId) return;
      console.error("Failed to fetch comments", error);
      setLoadFailed(true);
    }
  };

  // From where the list ends, not from a page number: a comment added or deleted meanwhile
  // would otherwise make one skipped or shown twice.
  const loadMore = async () => {
    const requestedItineraryId = itineraryId;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const page = await getCommentsPage(requestedItineraryId, { limit: COMMENTS_PAGE_SIZE, offset: nextCommentsOffset(comments) });
      if (currentItineraryIdRef.current !== requestedItineraryId) return;
      // An empty page is the end, whatever the total says: asking again would never end.
      if (page.comments.length === 0) {
        setTotalCount(comments.length);
        return;
      }
      setComments((prev) => withCommentsPage(prev, page.comments));
      syncCount(page.totalCount);
    } catch (error) {
      if (currentItineraryIdRef.current !== requestedItineraryId) return;
      console.error("Failed to load more comments", error);
      setLoadMoreFailed(true);
    } finally {
      if (currentItineraryIdRef.current === requestedItineraryId) setLoadingMore(false);
    }
  };

  useEffect(() => {
    currentItineraryIdRef.current = itineraryId;
    setComments([]);
    setTotalCount(0);
    setHasLoaded(false);
    setLoadFailed(false);
    setLoadMoreFailed(false);
    setLoadingMore(false);
    handledCommentHashRef.current = null;
    if (itineraryId) fetchComments();
  }, [itineraryId]); // eslint-disable-line react-hooks/exhaustive-deps -- a fresh start for each trip

  useEffect(() => {
    const match = location.hash.match(/^#comment-(.+)$/);
    const targetId = match?.[1];
    if (!targetId || handledCommentHashRef.current === targetId) return;
    if (!comments.some((c) => c.id === targetId)) {
      // The comment linked to may be on a page not loaded yet.
      if (hasMore && !loadingMore && !loadMoreFailed) loadMore();
      return;
    }
    handledCommentHashRef.current = targetId;
    document.getElementById(`comment-${targetId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedCommentId(targetId);
    const timeout = setTimeout(() => setHighlightedCommentId(null), COMMENT_HIGHLIGHT_DURATION_MS);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comments, location.hash, loadingMore, loadMoreFailed]);

  const handleAddComment = async () => {
    if (!newComment.trim() || loading) return;
    setLoading(true);
    try {
      const comment = await addComment(itineraryId, newComment);
      trackEvent(ANALYTICS_EVENTS.COMMENT_POSTED);
      setComments((prev) => withPostedComment(prev, comment));
      syncCount(totalCount + 1);
      setNewComment("");
    } catch (error) {
      console.error("Failed to add comment", error);
      toast.error(t("comments.couldNotPost"));
    } finally {
      setLoading(false);
    }
  };

  const replyTo = (username) => {
    setNewComment((text) => (text.startsWith(`@${username} `) ? text : `@${username} ${text}`));
    fieldRef.current?.focus();
  };

  const askToDelete = (commentId) => {
    setCommentToDelete(commentId);
    setIsModalOpen(true);
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((comment) => comment.id !== commentId));
      syncCount(Math.max(totalCount - 1, 0));
    } catch (error) {
      console.error("Failed to delete comment", error);
      toast.error(t("comments.couldNotDelete"));
    }
  };

  const menuItems = ({ id, user }) => {
    const isOwn = user?.id === authUser?.id;
    return [
      !isOwn && !reportedCommentIds.has(id) && { key: "report", label: t("report.button"), Icon: IoFlagOutline, onSelect: () => setCommentToReport(id) },
      (isOwn || authUser?.id === itineraryOwnerId) && { key: "delete", label: t("comments.delete"), Icon: IoTrashOutline, onSelect: () => askToDelete(id), danger: true },
    ].filter(Boolean);
  };

  return (
    <div className="comments">
      {header(totalCount)}

      <div className="comments__list">
        {loadFailed && comments.length === 0 ? (
          <LoadError message={t("comments.loadFailed")} onRetry={fetchComments} />
        ) : !hasLoaded ? (
          <div className="skeleton comments__skeleton" role="status" aria-busy="true" aria-label={t("common.loading")} />
        ) : comments.length === 0 ? (
          <EmptyState Icon={IoChatbubbleOutline} title={t("comments.beFirst")} />
        ) : (
          <ul className="comments__items">
            {comments.map((comment) => {
              const items = isAuthenticated ? menuItems(comment) : [];
              const isOwn = comment.user?.id === authUser?.id;
              return (
                <li
                  key={comment.id}
                  id={`comment-${comment.id}`}
                  className={`comment${highlightedCommentId === comment.id ? " comment--highlighted" : ""}`}
                >
                  <img
                    className="comment__avatar"
                    src={comment.user?.avatarUrl || generateAvatar(comment.user?.username)}
                    alt=""
                    onError={(event) => { event.currentTarget.src = generateAvatar(comment.user?.username); }}
                  />
                  <div className="comment__body">
                    <p className="comment__who">
                      <Link to={`/profile/${comment.user?.id}`}>@{comment.user?.username}</Link>
                      {(comment.createdAt || comment.postedAgo) && (
                        <span> · {comment.createdAt ? formatTimeAgo(t, comment.createdAt) : comment.postedAgo}</span>
                      )}
                    </p>
                    <p>{comment.content}</p>
                    {isAuthenticated && !isOwn && (
                      <button type="button" className="comment__reply" onClick={() => replyTo(comment.user?.username)}>
                        {t("comments.reply")}
                      </button>
                    )}
                    {reportedCommentIds.has(comment.id) && <p className="comment__reported">{t("report.reported")}</p>}
                  </div>
                  {items.length > 0 && (
                    <TripActionsMenu toggleClassName="comment__menu" label={t("comments.actionsFor", { username: comment.user?.username })} items={items} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {hasMore && (
          <div className="comments__more">
            {loadMoreFailed && <p role="alert">{t("comments.loadFailed")}</p>}
            <LoadingButton onClick={loadMore} isLoading={loadingMore}>
              {loadMoreFailed ? t("common.retry") : t("common.loadMore")}
            </LoadingButton>
          </div>
        )}
      </div>

      {isAuthenticated ? (
        <form className="comments__form" onSubmit={(event) => { event.preventDefault(); handleAddComment(); }}>
          <label htmlFor="new-comment" className="comments__label">{t("comments.write")}</label>
          <textarea
            id="new-comment"
            ref={fieldRef}
            value={newComment}
            onChange={(event) => setNewComment(event.target.value)}
            placeholder={t("comments.placeholder")}
            rows={1}
            maxLength={MAX_COMMENT_LENGTH}
            enterKeyHint="send"
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent?.isComposing) {
                event.preventDefault();
                handleAddComment();
              }
            }}
          />
          <button type="submit" disabled={loading || !newComment.trim()} className="btn btn--primary">
            {t(loading ? "comments.sending" : "comments.send")}
          </button>
        </form>
      ) : (
        <div className="comments__form comments__form--guest">
          <Link to="/login" state={returnToState(location)} className="btn btn--primary">{t("comments.logInToComment")}</Link>
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setCommentToDelete(null);
        }}
        onConfirm={async () => {
          if (commentToDelete) {
            await handleDeleteComment(commentToDelete);
            setIsModalOpen(false);
            setCommentToDelete(null);
          }
        }}
        title={t("comments.confirmDeletion")}
        description={t("comments.deleteDesc")}
        confirmText={t("comments.delete")}
        type="danger"
      />
      <ReportModal
        isOpen={commentToReport !== null}
        onClose={() => setCommentToReport(null)}
        onSent={(commentId) => setReportedCommentIds((previous) => new Set(previous).add(commentId))}
        targetType="comment"
        targetId={commentToReport}
      />
    </div>
  );
};

export default Comments;
