import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import Modal from "../../components/modal/Modal";
import { useFollow } from "../../hooks/useFollow";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useProfileData } from "../../hooks/useProfileData";
import { useShareLink } from "../../hooks/useShareLink";
import { useSavedTrips } from "../../hooks/useSavedTrips";
import JsonLd from "../../components/seo/JsonLd";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { optimizedImageUrl } from "../../utils/imageUrl";
import { buildProfileJsonLd } from "../../utils/jsonLd";
import { profileShareUrl } from "@tobeatraveller/shared";
import { getMyReferralInfo } from "../../services/referral";
import ReportModal from "../../components/report/ReportModal";
import { useBlock } from "../../hooks/useBlock";
import Error from "../error/Error";
import NotFound from "../error/NotFound";
import { setUserInfoItineraries } from "../../store/user/userInfoActions";
import OwnProfile from "./OwnProfile";
import ProfileSkeleton from "./ProfileSkeleton";
import VisitorProfile from "./VisitorProfile";

const HTTP_NOT_FOUND = 404;

// ─── Page ─────────────────────────────────────────────────────────────────────
// `id` comes from the address (/profile/:id) or, for a profile opened by
// name (/@username), from the page that looked the name up.
const Profile = ({ id: idFromName }) => {
  const { t } = useTranslation();
  const params = useParams();
  const id = idFromName ?? params.id;
  const authUser = useSelector(selectAuthUser);
  const {
    user, itineraries, loadingUser, error, retry,
    isMyProfile, itinerariesLoaded, itinerariesError, isAuthenticated,
  } = useProfileData(id);
  const dispatch = useDispatch();
  const { isFollowing, toggleFollow, isLoadingFollow } = useFollow(id);
  const { isBlocked, isLoadingBlock, toggleBlock } = useBlock(user?.id, !isMyProfile && isAuthenticated, user?.username);
  const [showUnfollowModal, setShowUnfollowModal] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  // Asked for up front, not on the click: browsers only let a page copy
  // right after the click, not after waiting for the API.
  const [ownReferralCode, setOwnReferralCode] = useState(null);
  useEffect(() => {
    if (!isMyProfile) return;
    let cancelled = false;
    getMyReferralInfo()
      .then((info) => { if (!cancelled) setOwnReferralCode(info.referralCode); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isMyProfile]);
  const shareLink = useShareLink();
  // Only for the owner: saved trips are private.
  const savedTrips = useSavedTrips(isMyProfile);

  const followsYou = !isMyProfile && isAuthenticated &&
    user?.followingListIds?.some((u) => String(u.id) === String(authUser?.id));

  const profileDescription = user?.bio || user?.about
    || (user && t("profile.metaDescriptionFallback", { username: user.username }));
  const profileImage = optimizedImageUrl(user?.avatarUrl, { width: 1200 });

  usePageMeta({
    title: user && `@${user.username}`,
    description: profileDescription,
    image: profileImage,
    type: "profile",
  });

  const profileJsonLd = buildProfileJsonLd({
    user,
    description: profileDescription,
    image: profileImage,
    url: user && profileShareUrl(window.location.origin, user.username),
  });

  // Asking again cannot bring back a profile that does not exist or is not available to this viewer.
  if (error?.status === HTTP_NOT_FOUND) return <NotFound message={t("errors.profileUnavailable")} />;
  if (error) return <Error message={t("errors.profileLoad")} onRetry={retry} />;

  // Blocking asks first: it ends any follow and hides their comments. Unblocking does not.
  const handleBlockClick = () => {
    if (isBlocked) toggleBlock();
    else setShowBlockModal(true);
  };

  const handleFollowToggle = () => {
    if (isFollowing) setShowUnfollowModal(true);
    else toggleFollow();
  };

  // By name (/@tbat), and on your own profile with your invite code, so
  // whoever signs up from it counts as invited by you.
  const shareProfile = () => shareLink({
    title: `@${user.username}`,
    url: profileShareUrl(window.location.origin, user.username, isMyProfile ? ownReferralCode : null),
  });

  return (
    <section className="section__container">
      {profileJsonLd && <JsonLd data={profileJsonLd} />}
      {loadingUser || !user ? (
        <ProfileSkeleton />
      ) : !isMyProfile ? (
        <VisitorProfile
          user={user}
          trips={itineraries ?? []}
          followsYou={followsYou}
          isAuthenticated={isAuthenticated}
          isFollowing={isFollowing}
          isLoadingFollow={isLoadingFollow}
          onFollowClick={handleFollowToggle}
          isBlocked={isBlocked}
          isLoadingBlock={isLoadingBlock}
          onBlockClick={handleBlockClick}
          onShare={shareProfile}
          onReport={() => setIsReportOpen(true)}
        />
      ) : (
        <OwnProfile
          user={user}
          trips={itineraries ?? []}
          tripsLoaded={itinerariesLoaded}
          tripsError={itinerariesError}
          onRetryTrips={() => dispatch(setUserInfoItineraries())}
          savedTrips={savedTrips}
          onShare={shareProfile}
        />
      )}

      <ReportModal isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} targetType="user" targetId={user?.id} />

      <Modal
        isOpen={showBlockModal}
        onClose={() => setShowBlockModal(false)}
        onConfirm={() => { toggleBlock(); setShowBlockModal(false); }}
        title={t("block.confirmTitle", { username: user?.username })}
        description={t("block.confirmDesc")}
        confirmText={t("block.confirmButton")}
        type="danger"
      />

      <Modal
        isOpen={showUnfollowModal}
        onClose={() => setShowUnfollowModal(false)}
        onConfirm={() => { toggleFollow(); setShowUnfollowModal(false); }}
        title={t("profile.unfollowModal")}
        description={t("profile.unfollowDesc", { username: user?.username })}
        confirmText={t("profile.unfollow")}
        type="danger"
      />
    </section>
  );
};

export default Profile;
