import { useTranslation } from "react-i18next";
import "../../components/SkeletonBase.scss";
import "./ProfileView.scss";
import "./ProfileSkeleton.scss";

const SKELETON_TRIPS = 3;

export const TripRowsSkeleton = () => (
  <div className="profile-view__list" aria-hidden="true">
    {Array.from({ length: SKELETON_TRIPS }, (_, index) => <div key={index} className="skeleton profile-skeleton__trip" />)}
  </div>
);

// The profile's own shape while it arrives, whoever's it is.
const ProfileSkeleton = () => {
  const { t } = useTranslation();

  return (
    <div className="profile-view" role="status" aria-busy="true" aria-label={t("common.loading")}>
      <div className="profile-view__header">
        <div className="profile-view__who">
          <div className="skeleton profile-view__avatar" />
          <div className="profile-view__names profile-skeleton__names">
            <div className="skeleton skeleton--text" />
            <div className="skeleton skeleton--text shorter" />
          </div>
        </div>
        <div className="skeleton skeleton--text" />
        <div className="skeleton profile-skeleton__button" />
      </div>
      <TripRowsSkeleton />
    </div>
  );
};

export const ProfileLoadingSkeleton = () => (
  <section className="section__container"><ProfileSkeleton /></section>
);

export default ProfileSkeleton;
