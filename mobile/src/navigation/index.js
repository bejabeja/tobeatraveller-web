import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MOMENT_KINDS, momentFromShareRequest, PASSPORT_SHARE_MOMENT, refreshUnreadCount, selectAuthUser, selectIsAuthenticated, selectUnreadCount,
} from '@tobeatraveller/shared';
import { COLORS, RADIUS, TEXT, THEME } from '../utils/styles';
import { usePushNotificationNavigation } from '../hooks/usePushNotifications';
import { useAchievementCelebrations } from '../hooks/useAchievementCelebrations';
import AchievementCelebration from '../components/AchievementCelebration';
import AnalyticsConsentBanner from '../components/AnalyticsConsentBanner';
import { SIGN_IN_REASONS, SignInPromptProvider, useSignInPrompt } from '../components/SignInPrompt';

import HomeScreen from '../screens/home/HomeScreen';
import ExploreScreen from '../screens/explore/ExploreScreen';
import SavedScreen from '../screens/saved/SavedScreen';
import CommunityScreen from '../screens/community/CommunityScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import ContactScreen from '../screens/contact/ContactScreen';
import FeedbackScreen from '../screens/feedback/FeedbackScreen';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import SubscriptionScreen from '../screens/subscription/SubscriptionScreen';
import ReferralScreen from '../screens/referral/ReferralScreen';
import ItineraryScreen from '../screens/itinerary/ItineraryScreen';
import EditItineraryScreen from '../screens/itinerary/EditItineraryScreen';
import EditExperienceScreen from '../screens/itinerary/EditExperienceScreen';
import CreateItineraryScreen from '../screens/itinerary/CreateItineraryScreen';
import PlanExperienceScreen from '../screens/itinerary/PlanExperienceScreen';
import MyItinerariesScreen from '../screens/myItineraries/MyItinerariesScreen';
import FollowsScreen from '../screens/follows/FollowsScreen';
import VanLogScreen from '../screens/vanLog/VanLogScreen';
import VanLogEntryFormScreen from '../screens/vanLog/VanLogEntryFormScreen';
import SuppliesScreen from '../screens/supplies/SuppliesScreen';
import SupplyFormScreen from '../screens/supplies/SupplyFormScreen';
import VehicleScreen from '../screens/vehicle/VehicleScreen';
import VehicleProfileFormScreen from '../screens/vehicle/VehicleProfileFormScreen';
import MaintenanceReminderFormScreen from '../screens/vehicle/MaintenanceReminderFormScreen';
import PackingListsScreen from '../screens/packingChecklist/PackingListsScreen';
import PackingListScreen from '../screens/packingChecklist/PackingListScreen';
import LifeDiaryScreen from '../screens/lifeDiary/LifeDiaryScreen';
import LifeDiaryEntryFormScreen from '../screens/lifeDiary/LifeDiaryEntryFormScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import TermsScreen from '../screens/legal/TermsScreen';
import PrivacyPolicyScreen from '../screens/legal/PrivacyPolicyScreen';
import PendingChangesScreen from '../screens/pendingChanges/PendingChangesScreen';
import PassportScreen from '../screens/passport/PassportScreen';
import RecapScreen from '../screens/recap/RecapScreen';

const MAX_TAB_BADGE = 99;
const Stack = createNativeStackNavigator();

// Badges and countries are granted in the background right after saving:
// checking shortly after moving to another screen (usually right after
// saving) celebrates them without waiting for the next poll.
const CELEBRATION_CHECK_DELAY_MS = 2000;
const Tab = createBottomTabNavigator();

const TAB_ICONS = {
  Home:      { active: 'home',    inactive: 'home-outline'    },
  Explore:   { active: 'compass', inactive: 'compass-outline' },
  Community: { active: 'people',  inactive: 'people-outline'  },
  Profile:   { active: 'person',  inactive: 'person-outline'  },
};

const CreateButton = ({ onPress, label }) => (
  <TouchableOpacity style={tb.createWrap} onPress={onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={label}>
    <View style={tb.createCircle}>
      <Ionicons name="add" size={28} color="#fff" />
    </View>
  </TouchableOpacity>
);

// Room for the icon and its label; the phone's bottom inset (the iPhone home
// indicator) is added on top so neither ends up under it.
const TAB_BAR_HEIGHT = 68;
const TAB_BAR_BOTTOM_PADDING = 8;

const TabNavigator = ({ navigation }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [showSheet, setShowSheet] = useState(false);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const unreadCount = useSelector(selectUnreadCount);
  const promptSignIn = useSignInPrompt();

  // Creating needs an account: better to say so now than after filling in a whole trip.
  const openCreateSheet = () => {
    if (isAuthenticated) setShowSheet(true);
    else promptSignIn(SIGN_IN_REASONS.CREATE);
  };

  return (
    <>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: THEME.secondary,
          tabBarStyle: {
            borderTopColor: THEME.line,
            borderTopWidth: 1,
            height: TAB_BAR_HEIGHT + insets.bottom,
            paddingBottom: TAB_BAR_BOTTOM_PADDING + insets.bottom,
            paddingTop: 6,
            backgroundColor: THEME.surface,
          },
          tabBarLabelStyle: { fontSize: TEXT.label, lineHeight: 15, fontWeight: '500' },
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons
              name={TAB_ICONS[route.name]
                ? (focused ? TAB_ICONS[route.name].active : TAB_ICONS[route.name].inactive)
                : 'add'}
              size={size}
              color={color}
            />
          ),
        })}
      >
        <Tab.Screen name="Home"      component={HomeScreen}      options={{
            tabBarLabel: t('nav.home'),
            tabBarBadge: isAuthenticated && unreadCount > 0 ? (unreadCount > MAX_TAB_BADGE ? `${MAX_TAB_BADGE}+` : unreadCount) : undefined,
            tabBarBadgeStyle: { backgroundColor: COLORS.primary, fontSize: 11 },
            tabBarAccessibilityLabel: unreadCount > 0 ? t('notifications.newCount', { count: unreadCount }) : undefined,
          }}
        />
        <Tab.Screen name="Explore"   component={ExploreScreen}   options={{ tabBarLabel: t('nav.explore') }} />
        <Tab.Screen
          name="Create"
          component={CreateItineraryScreen}
          options={{
            tabBarLabel: () => null,
            tabBarButton: () => <CreateButton onPress={openCreateSheet} label={t('nav.createSheetTitle')} />,
          }}
        />
        {/* "Community" everywhere else in the app (page title, web nav); this
            used to say "People" here, the only place that named it differently. */}
        <Tab.Screen name="Community" component={CommunityScreen} options={{ tabBarLabel: t('community.title') }} />
        <Tab.Screen name="Profile"   component={ProfileScreen}   options={{ tabBarLabel: isAuthenticated ? t('nav.profile') : t('nav.login') }} />
      </Tab.Navigator>

      {/* Create type bottom sheet */}
      <Modal visible={showSheet} animationType="slide" transparent onRequestClose={() => setShowSheet(false)}>
        <View style={tb.backdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            onPress={() => setShowSheet(false)}
            activeOpacity={1}
            accessibilityRole="button"
            accessibilityLabel={t('nav.createSheetCancel')}
          />
          <View style={tb.sheet}>
            <View style={tb.handle} />
            <Text style={tb.sheetTitle}>{t('nav.createSheetTitle')}</Text>

            {/* Option 1: Itinerary */}
            <TouchableOpacity
              style={tb.option}
              accessibilityRole="button"
              onPress={() => { setShowSheet(false); navigation.navigate('CreateItinerary'); }}
              activeOpacity={0.85}
            >
              <View style={tb.optionIcon}>
                <Ionicons name="map-outline" size={24} color={COLORS.accent} />
              </View>
              <View style={tb.optionText}>
                <Text style={tb.optionTitle}>{t('nav.createSheetItinerary')}</Text>
                <Text style={tb.optionDesc}>{t('nav.createSheetItineraryDesc')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={THEME.secondary} />
            </TouchableOpacity>

            {/* Option 2: Experience */}
            <TouchableOpacity
              style={tb.option}
              accessibilityRole="button"
              onPress={() => { setShowSheet(false); navigation.navigate('PlanExperience'); }}
              activeOpacity={0.85}
            >
              <View style={tb.optionIcon}>
                <Ionicons name="flash-outline" size={24} color={COLORS.accent} />
              </View>
              <View style={tb.optionText}>
                <Text style={tb.optionTitle}>{t('nav.createSheetExperience')}</Text>
                <Text style={tb.optionDesc}>{t('nav.createSheetExperienceDesc')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={THEME.secondary} />
            </TouchableOpacity>

            <TouchableOpacity style={tb.cancelBtn} onPress={() => setShowSheet(false)}>
              <Text style={tb.cancelText}>{t('nav.createSheetCancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

const tb = StyleSheet.create({
  createWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -12,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 36, gap: 12,
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: THEME.control, alignSelf: 'center', marginBottom: 8 },
  sheetTitle: { fontSize: TEXT.card, fontWeight: '600', color: THEME.text, marginBottom: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: THEME.line },
  optionIcon: { width: 48, height: 48, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accentLight },
  optionText: { flex: 1 },
  optionTitle: { fontSize: TEXT.body, fontWeight: '600', color: THEME.text, marginBottom: 2 },
  optionDesc: { fontSize: TEXT.small, color: THEME.secondary, lineHeight: 19 },
  cancelBtn: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  cancelText: { fontSize: TEXT.body, color: COLORS.accent, fontWeight: '600' },
  createCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    ...Platform.select({
      web: { boxShadow: '0px 4px 12px rgba(30, 77, 85,0.35)' },
      default: {
        shadowColor: COLORS.accent,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.45,
        shadowRadius: 10,
        elevation: 10,
      },
    }),
  },
});

const Navigation = () => {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const authUser = useSelector(selectAuthUser);
  const unreadCount = useSelector(selectUnreadCount);
  const navigationRef = useNavigationContainerRef();
  const [isNavigationReady, setIsNavigationReady] = useState(false);
  usePushNotificationNavigation(navigationRef, isNavigationReady);
  const userId = isAuthenticated ? authUser?.id : null;
  const celebrations = useAchievementCelebrations(userId, unreadCount);
  const celebrationCheck = useRef(null);

  useEffect(() => () => clearTimeout(celebrationCheck.current), []);

  const onNavigationChange = () => {
    // Opened from its notification or push, the card of that badge or
    // country is already on screen: no celebration of it on top.
    const moment = momentFromShareRequest(navigationRef.getCurrentRoute()?.params ?? {});
    if (moment) celebrations.skip(moment);
    if (!isAuthenticated) return;
    clearTimeout(celebrationCheck.current);
    celebrationCheck.current = setTimeout(() => dispatch(refreshUnreadCount()), CELEBRATION_CHECK_DELAY_MS);
  };

  const shareCelebration = ({ moment }) => {
    celebrations.dismissAll();
    navigationRef.navigate('Passport', {
      userId,
      share: PASSPORT_SHARE_MOMENT,
      ...(moment.kind === MOMENT_KINDS.COUNTRY ? { country: moment.code } : { badge: moment.code }),
    });
  };

  return (
    <NavigationContainer ref={navigationRef} onReady={() => setIsNavigationReady(true)} onStateChange={onNavigationChange}>
      <SignInPromptProvider navigate={(screen) => navigationRef.navigate(screen)}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={TabNavigator} />
        <Stack.Screen name="Explore" component={ExploreScreen} />
        <Stack.Screen name="Itinerary" component={ItineraryScreen} />
        <Stack.Screen name="UserProfile" component={ProfileScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Subscription" component={SubscriptionScreen} />
        <Stack.Screen name="Referral" component={ReferralScreen} />
        <Stack.Screen name="EditItinerary" component={EditItineraryScreen} />
        <Stack.Screen name="EditExperience" component={EditExperienceScreen} />
        <Stack.Screen name="CreateItinerary" component={CreateItineraryScreen} />
        <Stack.Screen name="PlanExperience" component={PlanExperienceScreen} />
        <Stack.Screen name="Community" component={CommunityScreen} />
        <Stack.Screen name="MyItineraries" component={MyItinerariesScreen} />
        <Stack.Screen name="Follows" component={FollowsScreen} options={{ presentation: 'formSheet', headerShown: false }} />
        <Stack.Screen name="Saved" component={SavedScreen} />
        <Stack.Screen name="VanLog" component={VanLogScreen} />
        <Stack.Screen name="VanLogEntryForm" component={VanLogEntryFormScreen} />
        <Stack.Screen name="Supplies" component={SuppliesScreen} />
        <Stack.Screen name="SupplyForm" component={SupplyFormScreen} />
        <Stack.Screen name="Vehicle" component={VehicleScreen} />
        <Stack.Screen name="VehicleProfileForm" component={VehicleProfileFormScreen} />
        <Stack.Screen name="MaintenanceReminderForm" component={MaintenanceReminderFormScreen} />
        <Stack.Screen name="PackingChecklist" component={PackingListsScreen} />
        <Stack.Screen name="PackingList" component={PackingListScreen} />
        <Stack.Screen name="LifeDiary" component={LifeDiaryScreen} />
        <Stack.Screen name="LifeDiaryEntryForm" component={LifeDiaryEntryFormScreen} />
        <Stack.Screen name="Contact" component={ContactScreen} />
        <Stack.Screen name="Feedback" component={FeedbackScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="PendingChanges" component={PendingChangesScreen} />
        <Stack.Screen name="Passport" component={PassportScreen} />
        {/* Full screen, like any stories viewer. */}
        <Stack.Screen name="Recap" component={RecapScreen} options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="Terms" component={TermsScreen} />
        <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
        {!isAuthenticated && (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          </>
        )}
      </Stack.Navigator>
      </SignInPromptProvider>
      <AnalyticsConsentBanner onLearnMore={() => navigationRef.navigate('PrivacyPolicy')} />
      {celebrations.celebration && (
        <AchievementCelebration
          celebration={celebrations.celebration}
          position={celebrations.position}
          total={celebrations.total}
          onDismiss={celebrations.dismiss}
          onShare={shareCelebration}
        />
      )}
    </NavigationContainer>
  );
};

export default Navigation;
