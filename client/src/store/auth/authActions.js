import { toast } from "react-hot-toast";
import { resetPassword, userFacingError } from "@tobeatraveller/shared";
import i18n from "../../i18n";
import { completeGoogleSignup, createNewUser, login, logout } from "../../services/auth";
import { getUserForAuth } from "../../services/users";
import { resetAnalytics } from "../../utils/analytics";
import { resetUserInfo } from "../user/userInfoActions";
import { getUserHint, saveUserHint } from "./userHint";
import { clearOutbox } from "../../offline/outbox";
import { cacheClearAll } from "../../utils/offlineCache";
import { countAccountCreated } from "../../utils/visitCount";
import { renewPush, unregisterPush, unsubscribeFromPush } from "../../utils/webPush";

// What the forms need to put the error next to its field: the API's status and field, not its
// English words, which may change.
const authFailure = (error) => ({ message: error.message, status: error.status, field: error.field });

const UNAUTHORIZED_STATUS = 401;

// Only what no field of the form says already.
const sayFailure = (error, fallbackKey) => {
    if (error.field || error.status === UNAUTHORIZED_STATUS) return;
    toast.error(userFacingError(i18n.t.bind(i18n), error, i18n.t(fallbackKey)));
};

const signIn = (dispatch, user, messageKey) => {
    saveUserHint(user);
    dispatch({ type: "@auth/login", payload: user });
    toast.success(i18n.t(messageKey));
};

export const createUser = (user, onSuccess) => {
    return async (dispatch) => {
        try {
            await createNewUser(user);
            countAccountCreated();
            signIn(dispatch, await login(user), "auth.accountCreated");
            onSuccess?.();
        } catch (error) {
            sayFailure(error, "auth.registrationFailed");
            dispatch({ type: "@auth/create-user", error: authFailure(error) });
        }
    };
};

export const loginUser = (user, onSuccess) => {
    return async (dispatch) => {
        try {
            signIn(dispatch, await login(user), "auth.welcomeBack");
            onSuccess?.();
        } catch (error) {
            sayFailure(error, "auth.loginFailed");
            dispatch({ type: "@auth/login", payload: null, error: authFailure(error) });
        }
    };
};

// The link proved the email is theirs, so the new password also signs them in. What fails is left
// for the page, which knows what to do with a link that is no longer good.
export const setNewPassword = (token, newPassword) => {
    return async (dispatch) => {
        const { user } = await resetPassword(token, newPassword);
        signIn(dispatch, user, "auth.newPasswordSaved");
    };
};

// Back from Google with the session already in its cookies: only the account is still to load.
export const finishGoogleSignIn = (onSuccess, onFailure) => {
    return async (dispatch) => {
        try {
            const user = await getUserForAuth();
            if (!user) throw new Error("No session after Google sign-in");
            signIn(dispatch, user, "auth.welcomeBack");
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
            signIn(dispatch, await completeGoogleSignup(signup), "auth.accountCreated");
            countAccountCreated();
            onSuccess();
        } catch (error) {
            // There is no field to say it next to.
            toast.error(userFacingError(i18n.t.bind(i18n), error, i18n.t("auth.registrationFailed")));
        }
    };
};

export const logoutUser = () => {
    return async (dispatch) => {
        try {
            // First, while the API still knows who is asking: this browser stops getting their pushes.
            await unregisterPush().catch(() => {});
            await logout();
            await unsubscribeFromPush().catch(() => {});
            saveUserHint(null);
            await clearOutbox();
            cacheClearAll();
            resetAnalytics();
            dispatch({ type: "@auth/logout" });
            dispatch(resetUserInfo());
            toast.success(i18n.t("auth.sessionClosed"));
        } catch {
            // Still signed in: their pushes go on.
            renewPush(i18n.resolvedLanguage).catch(() => {});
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
