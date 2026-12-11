import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { getAllFollowers, getAllFollowing } from "../services/followers";
import { getItinerariesByUserId } from "../services/itineraries";
import { getUserById } from "../services/users";
import { selectAuthUser, selectIsAuthenticated } from "../store/auth/authSelectors";
import { selectMe, selectMeLoading, selectMyFollowers, selectMyFollowing, selectMyItineraries, selectMyItinerariesError, selectMyItinerariesLoaded, selectMyItinerariesLoading } from "../store/user/userInfoSelectors";

export const useProfileData = (profileId, { withFollows = false } = {}) => {
    const authUser = useSelector(selectAuthUser)
    const userMe = useSelector(selectMe)
    const userMeLoading = useSelector(selectMeLoading)
    const myItineraries = useSelector(selectMyItineraries)
    const myItinerariesLoading = useSelector(selectMyItinerariesLoading)
    const myItinerariesLoaded = useSelector(selectMyItinerariesLoaded)
    const myItinerariesError = useSelector(selectMyItinerariesError)
    const myFollowers = useSelector(selectMyFollowers)
    const myFollowing = useSelector(selectMyFollowing)
    const isAuthenticated = useSelector(selectIsAuthenticated)

    const [userData, setUserData] = useState(null);
    const [userItineraries, setUserItineraries] = useState(null);

    const [followersData, setFollowersData] = useState(null);
    const [followingData, setFollowingData] = useState(null);
    const [loadingUser, setLoadingUser] = useState(true);
    const [loadingFollowers, setLoadingFollowers] = useState(withFollows);
    const [loadingFollowing, setLoadingFollowing] = useState(withFollows);
    const [loadingItineraries, setLoadingItineraries] = useState(true);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    // The effect runs again whenever userMe changes (e.g. after following someone in the list):
    // the follows of a profile already shown are refreshed in place, not swapped for a skeleton.
    const followsLoadedFor = useRef(null);

    const isMyProfile = String(authUser?.id) === String(profileId);

    const user = isMyProfile ? userMe : userData;
    const followers = isMyProfile ? myFollowers : followersData;
    const following = isMyProfile ? myFollowing : followingData;
    const itineraries = isMyProfile ? myItineraries : userItineraries;

    useEffect(() => {
        let cancelled = false;
        const fetchData = async () => {
            if (isAuthenticated && userMe === null && userMeLoading) return;
            if (!isMyProfile) {
                setLoadingUser(true);
                const followsShown = followsLoadedFor.current === profileId;
                setLoadingFollowers(withFollows && !followsShown);
                setLoadingFollowing(withFollows && !followsShown);
                setLoadingItineraries(true);
                setError(null);
                try {
                    const [userRes, itinerariesRes] = await Promise.all([
                        getUserById(profileId),
                        getItinerariesByUserId(profileId),
                    ]);
                    if (cancelled) return;
                    setUserData(userRes);
                    setUserItineraries(itinerariesRes);

                    if (withFollows && isAuthenticated) {
                        const [followersRes, followingRes] = await Promise.all([
                            getAllFollowers(profileId),
                            getAllFollowing(profileId),
                        ]);
                        if (cancelled) return;
                        setFollowersData(followersRes);
                        setFollowingData(followingRes);
                        followsLoadedFor.current = profileId;
                    }
                } catch (err) {
                    if (!cancelled) setError(err);
                } finally {
                    if (!cancelled) {
                        setLoadingUser(false);
                        setLoadingFollowers(false);
                        setLoadingFollowing(false);
                        setLoadingItineraries(false);
                    }
                }
            } else {
                setLoadingUser(false);
                setLoadingFollowers(false);
                setLoadingFollowing(false);
                setLoadingItineraries(false);
            }
        };

        fetchData();
        return () => { cancelled = true; };
    }, [profileId, isMyProfile, isAuthenticated, userMe, userMeLoading, withFollows, attempt]);


    return {
        user,
        followers,
        following,
        itineraries,
        isMyProfile,
        loadingUser,
        loadingFollowers,
        loadingFollowing,
        loadingItineraries: isMyProfile ? myItinerariesLoading : loadingItineraries,
        itinerariesLoaded: isMyProfile ? myItinerariesLoaded : !loadingItineraries,
        itinerariesError: isMyProfile ? myItinerariesError : null,
        error,
        retry: () => setAttempt((count) => count + 1),
        isAuthenticated
    };
};
