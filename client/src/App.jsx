import { Suspense, useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import "./App.scss";
import CookieConsentBanner from "./components/cookieConsent/CookieConsentBanner";
import Footer from "./components/footer/Footer";
import Navbar from "./components/navbar/Navbar";
import { useIsPhone } from "./hooks/useScreen";
import { OPEN_CALCULATOR_PATH, OPEN_CHECKLIST_PATH, OPEN_TOOL_PATHS } from "./utils/openToolPaths";
import { SOCIAL_ROUTES_PATH } from "./utils/socialRoutesPath";
import EmailVerificationBanner from "./components/emailVerification/EmailVerificationBanner";
import Topbar from "./components/topbar/Topbar";
import PageAnnouncer from "./components/pageAnnouncer/PageAnnouncer";
import SkipLink from "./components/skipLink/SkipLink";
import Spinner from "./components/spinner/Spinner";
import InternalGuard from "./pages/InternalGuard";
import PrivateLayout from "./pages/PrivateLayout";
import SignedOutLayout from "./pages/SignedOutLayout";
import { clearError, initAuthUser } from "./store/auth/authActions";
import {
  momentFromShareRequest,
  PASSPORT_MOMENT_BADGE_PARAM,
  PASSPORT_MOMENT_COUNTRY_PARAM,
  PASSPORT_SHARE_PARAM,
  loadAppConfig,
  refreshUnreadCount,
  CELEBRATION_CHECK_DELAY_MS,
  selectUnreadCount,
  selectBillingConfirmedOff,
  selectAppConfigLoaded,
  selectAppConfigFailed,
  ADMIN_ROLES,
} from "@tobeatraveller/shared";
import { useRenewPush } from "./hooks/useRenewPush";
import { useOutboxSync } from "./offline/useOutbox";
import { useCanonicalUrl } from "./hooks/useCanonicalUrl";
import { useFocusOnNavigate } from "./hooks/useFocusOnNavigate";
import { useScrollToTopOnNavigate } from "./hooks/useScrollToTopOnNavigate";
import { identifyUser, initAnalyticsIfConsented } from "./utils/analytics";
import { rememberCampaignFrom } from "./utils/campaignAttribution";
import { lazyWithReload } from "./utils/lazyWithReload";
import { useRetryAppConfig } from "./hooks/useRetryAppConfig";
import { useSyncPendingDeclaredCountries } from "./hooks/useSyncPendingDeclaredCountries";
import { useSyncUserLanguage } from "./hooks/useSyncUserLanguage";
import { useAchievementCelebrations } from "./hooks/useAchievementCelebrations";
import ErrorBoundary from "./components/errorBoundary/ErrorBoundary";
import PageSkeleton from "./components/pageSkeleton/PageSkeleton";
import AchievementCelebration from "./components/celebration/AchievementCelebration";

import CustomToaster from "./components/toast/CustomToaster";
import {
  selectAuthUser,
  selectIsAuthenticated,
} from "./store/auth/authSelectors";
import { initFilters } from "./store/filters/filterActions";
import { loadMyUserInfo } from "./store/user/userInfoActions";
import { selectMe } from "./store/user/userInfoSelectors";

// Code-split per route so the initial bundle isn't the whole app.
const Home = lazyWithReload(() => import("./pages/home/Home"));
const Login = lazyWithReload(() => import("./pages/auth/Login"));
const Signup = lazyWithReload(() => import("./pages/auth/Signup"));
const ForgotPassword = lazyWithReload(() => import("./pages/auth/ForgotPassword"));
const GoogleSignedIn = lazyWithReload(() => import("./pages/auth/GoogleSignedIn"));
const GoogleSignup = lazyWithReload(() => import("./pages/auth/GoogleSignup"));
const ResetPassword = lazyWithReload(() => import("./pages/auth/ResetPassword"));
const Explore = lazyWithReload(() => import("./pages/explore/Explore"));
const Search = lazyWithReload(() => import("./pages/search/Search"));
const ExplorePeople = lazyWithReload(() => import("./pages/explore/ExplorePeople"));
const Contact = lazyWithReload(() => import("./pages/legal/Contact"));
const VerifyEmail = lazyWithReload(() => import("./pages/auth/VerifyEmail"));
const PrivacyPolicy = lazyWithReload(() => import("./pages/legal/PrivacyPolicy"));
const Terms = lazyWithReload(() => import("./pages/legal/Terms"));
const OpenChecklist = lazyWithReload(() => import("./pages/openTools/OpenChecklist"));
const OpenCalculator = lazyWithReload(() => import("./pages/openTools/OpenCalculator"));
const SocialRoutes = lazyWithReload(() => import("./pages/social/SocialRoutes"));
const Profile = lazyWithReload(() => import("./pages/profile/Profile"));
const ProfileByHandle = lazyWithReload(() => import("./pages/profile/ProfileByHandle"));
const NotFound = lazyWithReload(() => import("./pages/error/NotFound"));
const Itinerary = lazyWithReload(() => import("./pages/itinerary/Itinerary"));
const TripComments = lazyWithReload(() => import("./pages/itinerary/TripComments"));
const TripDraft = lazyWithReload(() => import("./pages/itinerary/draft/TripDraft"));
const Follows = lazyWithReload(() => import("./pages/follows/Follows"));
const Passport = lazyWithReload(() => import("./pages/passport/Passport"));
const Recap = lazyWithReload(() => import("./pages/recap/Recap"));
const Notifications = lazyWithReload(() => import("./pages/notifications/Notifications"));
const EditProfile = lazyWithReload(() => import("./pages/profile/EditProfile"));
const Settings = lazyWithReload(() => import("./pages/settings/Settings"));
const SubscriptionRoute = lazyWithReload(() => import("./pages/subscription/SubscriptionRoute"));
const Referral = lazyWithReload(() => import("./pages/referral/Referral"));
const Tools = lazyWithReload(() => import("./pages/tools/Tools"));
const VanLog = lazyWithReload(() => import("./pages/vanLog/VanLog"));
const Supplies = lazyWithReload(() => import("./pages/supplies/Supplies"));
const Vehicle = lazyWithReload(() => import("./pages/vehicle/Vehicle"));
const PackingLists = lazyWithReload(() => import("./pages/packingChecklist/PackingLists"));
const PackingList = lazyWithReload(() => import("./pages/packingChecklist/PackingList"));
const LifeDiary = lazyWithReload(() => import("./pages/lifeDiary/LifeDiary"));
const CreateItinerary = lazyWithReload(() => import("./pages/itinerary/create/CreateItinerary"));
const EditExperience = lazyWithReload(() => import("./pages/experience/EditExperience"));
const EditItinerary = lazyWithReload(() => import("./pages/itinerary/edit/EditItinerary"));
const InternalDashboard = lazyWithReload(() => import("./pages/internal/InternalDashboard"));
const InternalUsers = lazyWithReload(() => import("./pages/internal/InternalUsers"));
const InternalAuditLog = lazyWithReload(() => import("./pages/internal/InternalAuditLog"));
const InternalReferrals = lazyWithReload(() => import("./pages/internal/InternalReferrals"));
const InternalReports = lazyWithReload(() => import("./pages/internal/InternalReports"));
const InternalFeedback = lazyWithReload(() => import("./pages/internal/InternalFeedback"));
const InternalSignups = lazyWithReload(() => import("./pages/internal/InternalSignups"));
const InternalEmails = lazyWithReload(() => import("./pages/internal/InternalEmails"));
const InternalVisits = lazyWithReload(() => import("./pages/internal/InternalVisits"));
const InternalLimits = lazyWithReload(() => import("./pages/internal/InternalLimits"));

const App = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const userAuthenticated = useSelector(selectAuthUser);
  const unreadCount = useSelector(selectUnreadCount);
  const userMe = useSelector(selectMe);
  const billingConfirmedOff = useSelector(selectBillingConfirmedOff);
  const appConfigLoaded = useSelector(selectAppConfigLoaded);
  const appConfigFailed = useSelector(selectAppConfigFailed);
  const celebrations = useAchievementCelebrations(isAuthenticated ? userAuthenticated?.id : null, unreadCount);

  useCanonicalUrl(location.pathname);
  useScrollToTopOnNavigate();
  const mainRef = useRef(null);
  useFocusOnNavigate(mainRef);
  // Countries marked as a visitor on a shared passport, saved once signed in.
  useSyncPendingDeclaredCountries(isAuthenticated ? userAuthenticated?.id : null);
  useSyncUserLanguage(isAuthenticated ? userAuthenticated?.id : null);
  useRenewPush(isAuthenticated ? userAuthenticated?.id : null);
  useRetryAppConfig();
  const sessionUser = userMe ?? userAuthenticated;
  const mayEditOffline = Boolean(billingConfirmedOff || sessionUser?.isPremium || ADMIN_ROLES.includes(sessionUser?.role));
  // A "no" is only an answer once the plan and the profile came back; opened without a
  // connection neither does, and the last known answer is used instead.
  useOutboxSync(
    isAuthenticated ? userAuthenticated?.id : null,
    mayEditOffline || (appConfigLoaded && !appConfigFailed && userMe) ? mayEditOffline : null
  );

  useEffect(() => {
    initAnalyticsIfConsented();
    rememberCampaignFrom(window.location.search);
    dispatch(initAuthUser());
    dispatch(initFilters());
    dispatch(loadAppConfig());
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated && userAuthenticated?.id) {
      dispatch(loadMyUserInfo(userAuthenticated.id));
      identifyUser(userAuthenticated);
    }
  }, [dispatch, isAuthenticated, userAuthenticated]);

  useEffect(() => {
    dispatch(clearError());
  }, [dispatch, location]);

  // Poll unread notification count every 30s and on tab focus
  useEffect(() => {
    if (!isAuthenticated) return;
    dispatch(refreshUnreadCount());
    const interval = setInterval(() => dispatch(refreshUnreadCount()), 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") dispatch(refreshUnreadCount());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [dispatch, isAuthenticated]);

  const { skip: skipCelebration } = celebrations;
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const moment = momentFromShareRequest({
      share: params.get(PASSPORT_SHARE_PARAM),
      country: params.get(PASSPORT_MOMENT_COUNTRY_PARAM),
      badge: params.get(PASSPORT_MOMENT_BADGE_PARAM),
    });
    if (moment) skipCelebration(moment);
  }, [location.search, skipCelebration]);

  // Badges and countries are granted in the background right after saving:
  // checking shortly after moving to another page (usually right after saving)
  // celebrates them without waiting for the next poll.
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const timeout = setTimeout(() => dispatch(refreshUnreadCount()), CELEBRATION_CHECK_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [dispatch, isAuthenticated, location.pathname]);

  const isPhone = useIsPhone();
  const publicRoutes = ["/", "/explore", "/explore/people", "/search", "/subscription", "/privacy-policy", "/terms", "/contact", SOCIAL_ROUTES_PATH, ...OPEN_TOOL_PATHS];

  const isAuthRoute = ["/login", "/register", "/register/google", "/google/signed-in", "/forgot-password", "/reset-password"].includes(location.pathname);

  const isPublicRoute = publicRoutes.some((route) => {
    const regex = new RegExp(`^${route.replace(/:[^\s/]+/g, "[^/]+")}$`);
    return regex.test(location.pathname);
  });

  // Signed in on a phone, the bottom bar takes its place.
  const hasFooter = isPublicRoute && !(isAuthenticated && isPhone);

  // Anonymous visitors get a horizontal top nav (marketing site layout)
  // instead of the logged-in app's left sidebar; not on auth routes, which
  // hide the nav entirely and always render full-width.
  const showMarketingNav = !isAuthenticated && !isAuthRoute;

  return (
    <div className={`App${showMarketingNav ? " App--marketing" : ""}`}>
      <SkipLink targetRef={mainRef} />
      <PageAnnouncer />
      <CustomToaster />
      <CookieConsentBanner />
      <div className={`side-content${isAuthRoute ? " side-content--hidden" : ""}`}>
        <Navbar />
      </div>
      <div className={`main-content${isAuthRoute ? " main-content--auth" : ""}`}>
        {isAuthenticated && !isAuthRoute && <Topbar />}
        {isAuthenticated && !isAuthRoute && <EmailVerificationBanner />}
        <main ref={mainRef} tabIndex={-1} className={`content${hasFooter ? " content--above-footer" : ""}`}>
          {/* Outside the boundary that starts afresh on each address: a new Suspense always shows its
              fallback, so going to a page whose code had not arrived showed the generic skeleton and
              then the page's own. Kept across pages, the router's transition keeps the page on screen
              until the next one's code is there, and that one shows only its own skeleton. */}
          <Suspense fallback={isAuthRoute ? <Spinner /> : <PageSkeleton />}>
            <ErrorBoundary key={location.pathname}>
              <Routes>
                {/* public routes */}
                <Route element={<SignedOutLayout />}>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Signup />} />
                </Route>
                <Route path="/register/google" element={<GoogleSignup />} />
                <Route path="/google/signed-in" element={<GoogleSignedIn />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/" element={<Home />} />
                <Route path="/explore" element={<Explore />} />
                <Route path="/explore/people" element={<ExplorePeople />} />
                <Route path="/search" element={<Search />} />
                {/* The address in the emails already sent. */}
                <Route path="/community" element={<Navigate to="/explore/people" replace />} />
                <Route path="/subscription" element={<SubscriptionRoute />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path={SOCIAL_ROUTES_PATH} element={<SocialRoutes />} />
                <Route path={OPEN_CHECKLIST_PATH} element={<OpenChecklist />} />
                <Route path={OPEN_CALCULATOR_PATH} element={<OpenCalculator />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/verify-email" element={<VerifyEmail />} />

                {/* routes to decide if private or not */}
                <Route path="/friend-profile/:id" element={<Profile />} />
                {/* Seen by guests too, as the Terms (section 2) say: following and the rest ask for an account. */}
                <Route path="/profile/:id" element={<Profile />} />
                {/* /@username. One segment, so it also catches unknown addresses and says so. */}
                <Route path="/:handle" element={<ProfileByHandle />} />
                <Route path="/itinerary/:id" element={<Itinerary />} />
                <Route path="/itinerary/:id/draft" element={<TripDraft />} />
                <Route path="/itinerary/:id/comments" element={<TripComments />} />
                <Route path="/profile/:id/followers" element={<Follows list="followers" />} />
                <Route path="/profile/:id/following" element={<Follows list="following" />} />
                <Route path="/profile/:id/passport" element={<Passport />} />

                {/* private routes */}
                <Route element={<PrivateLayout />}>
                  <Route path="/recap" element={<Recap />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/invite" element={<Referral />} />
                  {/* Your trips and the ones you saved live in your profile; kept so old links still land there. */}
                  <Route
                    path="/my-itineraries"
                    element={<Navigate to={`/profile/${userAuthenticated?.id}`} replace />}
                  />
                  <Route
                    path="/itineraries/saved"
                    element={<Navigate to={`/profile/${userAuthenticated?.id}`} replace />}
                  />
                  <Route path="/tools" element={<Tools />} />
                  <Route path="/van-log" element={<VanLog />} />
                  <Route path="/supplies" element={<Supplies />} />
                  <Route path="/vehicle" element={<Vehicle />} />
                  <Route path="/packing-checklist" element={<PackingLists />} />
                  <Route path="/packing-checklist/:listId" element={<PackingList />} />
                  <Route path="/life-diary" element={<LifeDiary />} />
                  <Route path="/profile/edit/:id" element={<EditProfile />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/create-itinerary" element={<CreateItinerary />} />
                  {/* Planning with AI is now a step of the trip form; kept so old links still land there. */}
                  <Route path="/create-experience" element={<Navigate to="/create-itinerary" replace />} />
                  <Route path="/experience/edit/:id" element={<EditExperience />} />
                  <Route path="/itinerary/edit/:id" element={<EditItinerary />} />

                  <Route element={<InternalGuard />}>
                    <Route path="/internal" element={<InternalDashboard />}>
                      <Route index element={<Navigate to="/internal/users" replace />} />
                      <Route path="users" element={<InternalUsers />} />
                      <Route path="audit-log" element={<InternalAuditLog />} />
                      <Route path="referrals" element={<InternalReferrals />} />
                      <Route path="reports" element={<InternalReports />} />
                      <Route path="feedback" element={<InternalFeedback />} />
                      <Route path="signups" element={<InternalSignups />} />
                      <Route path="emails" element={<InternalEmails />} />
                      <Route path="visits" element={<InternalVisits />} />
                      <Route path="limits" element={<InternalLimits />} />
                    </Route>
                  </Route>
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </ErrorBoundary>
          </Suspense>
        </main>

        {/* On a phone, signed in, all it has is in the settings and the bottom bar. */}
        {hasFooter && <Footer />}
      </div>

      {celebrations.celebration && !isAuthRoute && (
        <AchievementCelebration
          celebration={celebrations.celebration}
          userId={userAuthenticated.id}
          position={celebrations.position}
          total={celebrations.total}
          onDismiss={celebrations.dismiss}
          onShare={celebrations.dismissAll}
        />
      )}
    </div>
  );
};

export default App;
