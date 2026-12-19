import { toast } from "react-hot-toast";
import { userFacingError } from "@tobeatraveller/shared";
import i18n from "../../i18n";
import { completeGoogleSignup, createNewUser, login, logout } from "../../services/auth";
import { getUserForAuth } from "../../services/users";
import { resetAnalytics } from "../../utils/analytics";
import { resetUserInfo } from "../user/userInfoActions";
import { getUserHint, saveUserHint } from "./userHint";
import { clearOutbox } from "../../offline/outbox";
import { cacheClearAll } from "../../utils/offlineCache";

// What the forms need to put the error next to its field: the API's status and field, not its
// English words, which may change.
const authFailure = (error) => ({ message: error.message, status: error.status, field: error.field });

export const createUser = (user, onSuccess) => {
    return async (dispatch) => {
        try {
            await toast.promise(
                createNewUser(user),
                {
                    loading: i18n.t("auth.creatingAccount"),
                    success: i18n.t("auth.accountCreated"),
                    error: (err) => userFacingError(i18n.t.bind(i18n), err, i18n.t("auth.registrationFailed")),
                }
            );
            const newUser = await login(user);
            saveUserHint(newUser);
            dispatch({ type: "@auth/login", payload: newUser });
            if (onSuccess) onSuccess();
        } catch (error) {
            dispatch({ type: "@auth/create-user", error: authFailure(error) });
        }
    };
};

export const loginUser = (user, onSuccess) => {
    return async (dispatch) => {
        try {
            const newUser = await toast.promise(
                login(user),
                {
                    loading: i18n.t("auth.loggingIn"),
                    success: i18n.t("auth.welcomeBack"),
                    error: (err) => userFacingError(i18n.t.bind(i18n), err, i18n.t("auth.loginFailed")),
                }
            );
            saveUserHint(newUser);
            dispatch({ type: "@auth/login", payload: newUser });
            if (onSuccess) onSuccess();
        } catch (error) {
            dispatch({ type: "@auth/login", payload: null, error: authFailure(error) });
        }
    };
};

// Back from Google with the session already in its cookies: only the account is still to load.
export const finishGoogleSignIn = (onSuccess, onFailure) => {
    return async (dispatch) => {
        try {
            const user = await getUserForAuth();
            if (!user) throw new Error("No session after Google sign-in");
            saveUserHint(user);
            dispatch({ type: "@auth/login", payload: user });
            toast.success(i18n.t("auth.welcomeBack"));
            onSuccess();
        } catch {
            toast.error(i18n.t("auth.googleFailed"));
            onFailure();
        }
    };
};

export const createUserWithGoogle = (signup, onSuccess) => {
    return async (dispatch) => {
        try {
            const newUser = await toast.promise(
                completeGoogleSignup(signup),
                {
                    loading: i18n.t("auth.creatingAccount"),
                    success: i18n.t("auth.accountCreated"),
                    error: (err) => userFacingError(i18n.t.bind(i18n), err, i18n.t("auth.registrationFailed")),
                }
            );
            saveUserHint(newUser);
            dispatch({ type: "@auth/login", payload: newUser });
            onSuccess();
        } catch (error) {
            dispatch({ type: "@auth/create-user", error: authFailure(error) });
        }
    };
};

export const logoutUser = () => {
    return async (dispatch) => {
        try {
            await logout();
            saveUserHint(null);
            await clearOutbox();
            cacheClearAll();
            resetAnalytics();
            dispatch({ type: "@auth/logout" });
            dispatch(resetUserInfo());
            toast.success(i18n.t("auth.sessionClosed"));
        } catch {
            toast.error(i18n.t("auth.logoutFailed"));
        }
    };
};

export const initAuthUser = () => {
    return async (dispatch) => {
        // The session is in a cookie the page cannot see, so only the hint says whether there
        // may be one: with none, asking would only cost each visitor a 401 and a renewal.
        const lastUser = getUserHint();
        if (!lastUser) {
            dispatch({ type: "@auth/init", payload: null });
            dispatch(resetUserInfo());
            return;
        }
        try {
            const user = await getUserForAuth();
            saveUserHint(user);
            dispatch({ type: "@auth/init", payload: user });
        } catch {
            // The session couldn't be checked (no connection, the server
            // down), which doesn't mean it's over: whoever was signed in
            // stays signed in, as the hint of their last sign-in says.
            dispatch({ type: "@auth/init", payload: lastUser });
        }
    };
};

export const clearError = () => {
    return { type: "@auth/clearError" };
};

export const setImageAuthLoaded = () => {
    return { type: "@auth/setImageAuthLoaded" };
};
