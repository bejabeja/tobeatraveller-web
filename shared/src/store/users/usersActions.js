import { getAllUsers, getFeaturedUsers } from "../../services/users";
import { createLatestRequestTracker } from "../../utils/latestRequest.js";

const allUsersRequests = createLatestRequestTracker();

export const initAllUsers = (filters) => async (dispatch) => {
    const requestId = allUsersRequests.start();
    dispatch({ type: "@users/all/start" });
    try {
        const response = await getAllUsers(filters);
        if (!allUsersRequests.isLatest(requestId)) return;
        const { users, totalPages, currentPage, totalCount } = response;
        dispatch({
            type: "@users/all/success", payload: { users, totalPages, currentPage, totalCount }
        });
    } catch (err) {
        if (!allUsersRequests.isLatest(requestId)) return;
        dispatch({ type: "@users/all/fail", payload: err.message });
    }
};

export const initFeaturedUsers = () => async (dispatch) => {
    dispatch({ type: "@users/featured/start" });
    try {
        const users = await getFeaturedUsers();
        dispatch({ type: "@users/featured/success", payload: users });
    } catch (err) {
        dispatch({ type: "@users/featured/fail", payload: err.message });
    }
};

export const loadMoreUsers = (page, searchName = '', sortBy = 'username') => async (dispatch) => {
    const requestId = allUsersRequests.start();
    dispatch({ type: "@users/all/loadMoreStart" });
    try {
        const result = await getAllUsers({ page, searchName, sortBy });
        if (!allUsersRequests.isLatest(requestId)) return;
        dispatch({
            type: "@users/all/loadMoreSuccess",
            payload: {
                users: result.users,
                totalPages: result.totalPages,
                currentPage: result.currentPage,
            },
        });
    } catch (error) {
        if (!allUsersRequests.isLatest(requestId)) return;
        dispatch({ type: "@users/all/loadMoreFail" });
    }
};
