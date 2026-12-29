import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useFollow } from "../../hooks/useFollow";
import { generateAvatar } from "../../utils/constants/constants";
import { optimizedImageUrl } from "../../utils/imageUrl";

const AVATAR_WIDTH = 96;

const FollowRow = ({ user }) => {
  const { t } = useTranslation();
  const { toggleFollow, isFollowing, isMyUser, isLoadingFollow } = useFollow(user.id);

  return (
    <li className="follow-row">
      <Link to={`/profile/${user.id}`} className="follow-row__person">
        <img
          src={optimizedImageUrl(user.avatarUrl, { width: AVATAR_WIDTH }) || generateAvatar(user.username)}
          alt=""
          className="follow-row__avatar"
          onError={(event) => { event.currentTarget.src = generateAvatar(user.username); }}
        />
        <span className="follow-row__text">
          <strong className="follow-row__username">@{user.username}</strong>
          {(user.bio || user.name) && <span className="follow-row__bio">{user.bio || user.name}</span>}
        </span>
      </Link>
      {!isMyUser && (
        <button
          type="button"
          className={`btn ${isFollowing ? "btn--secondary btn--sm" : "btn--outline"}`}
          onClick={toggleFollow}
          disabled={isLoadingFollow}
          aria-label={`${t(isFollowing ? "profile.unfollow" : "profile.follow")} @${user.username}`}
        >
          {t(isFollowing ? "profile.following" : "profile.follow")}
        </button>
      )}
    </li>
  );
};

export default FollowRow;
