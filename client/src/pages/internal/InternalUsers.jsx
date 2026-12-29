import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import toast from "react-hot-toast";
import { DELETION_TOAST_OPTIONS } from "../../utils/toastOptions";
import { useTranslation } from "react-i18next";
import { ADMIN_NOTICE_MAX_LENGTH, ADMIN_ROLES, adminNoticeSchema, createLatestRequestTracker, formatDate, isIndefinitePremium, SUPERADMIN_ROLE, userFacingError } from "@tobeatraveller/shared";
import { IoEyeOutline, IoMailOutline, IoPeopleOutline, IoTrashOutline } from "react-icons/io5";
import { useSelector } from "react-redux";
import { TextAreaForm } from "../../components/form/InputForm";
import EmptyState from "../../components/emptyState/EmptyState";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import Modal from "../../components/modal/Modal";
import SearchInput from "../../components/searchInput/SearchInput";
import SelectMenu from "../../components/form/SelectMenu";
import Sheet from "../../components/sheet/Sheet";
import useDebouncedEffect from "../../hooks/useDebounced";
import { deleteUserById, getAllUsersForAdmin, sendAdminNotice, updateUserRole, updateUserTier } from "../../services/users";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { selectMe } from "../../store/user/userInfoSelectors";
import { generateAvatar } from "../../utils/constants/constants";
import UserDetailModal from "./UserDetailModal";
import "./InternalUsers.scss";

const PAGE_SIZE = 20;
const SKELETON_ROWS = 6;
const ASSIGNABLE_ROLES = ["user", "admin", "superadmin"];
const GIFT_PREMIUM_MONTHS = [1, 3, 12];
const REMOVE_PREMIUM = "free";
const GIFT_PREFIX = "gift:";
const TIER_FILTER_PREMIUM = "premium";
const TIER_FILTER_FREE = "free";

const InternalUsers = () => {
  const { t, i18n } = useTranslation();
  const authUser = useSelector(selectAuthUser);
  const meDetail = useSelector(selectMe);
  const currentUser = meDetail ?? authUser;
  const currentUserId = currentUser?.id;
  const actingAsSuperadmin = currentUser?.role === SUPERADMIN_ROLE;
  // As the API decides: nobody changes their own account here, and only a superadmin changes
  // or deletes one of the team, or makes someone a superadmin. What it would turn down is not offered.
  const canManage = (user) => user.id !== currentUserId && (actingAsSuperadmin || !ADMIN_ROLES.includes(user.role));
  const grantableRoles = actingAsSuperadmin ? ASSIGNABLE_ROLES : ASSIGNABLE_ROLES.filter((role) => role !== SUPERADMIN_ROLE);

  const [users, setUsers] = useState([]);
  const [searchName, setSearchName] = useState("");
  const [sortBy, setSortBy] = useState("username");
  const [roleFilter, setRoleFilter] = useState("");
  const [tierFilter, setTierFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updatingRoleId, setUpdatingRoleId] = useState(null);
  const [updatingTierId, setUpdatingTierId] = useState(null);
  // { kind: "delete" | "grantSuperadmin", user, newRole? }
  const [pendingAction, setPendingAction] = useState(null);
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [detailUser, setDetailUser] = useState(null);
  const [noticeUser, setNoticeUser] = useState(null);
  const [sendingNotice, setSendingNotice] = useState(false);
  // A slower answer to an earlier search or filter must not replace the one of the last.
  const [requests] = useState(createLatestRequestTracker);

  const noticeForm = useForm({
    resolver: zodResolver(adminNoticeSchema),
    defaultValues: { message: "" },
  });

  const loadUsers = (targetPage = 1, name = searchName, sort = sortBy, role = roleFilter, tier = tierFilter) => {
    const requestId = requests.start();
    setLoading(true);
    getAllUsersForAdmin({
      searchName: name,
      page: targetPage,
      limit: PAGE_SIZE,
      sortBy: sort,
      role: role || undefined,
      isPremium: tier === TIER_FILTER_PREMIUM ? true : tier === TIER_FILTER_FREE ? false : undefined,
    })
      .then((res) => {
        if (!requests.isLatest(requestId)) return;
        setUsers(res.users);
        setPage(res.currentPage);
        setTotalPages(res.totalPages);
        setError(null);
      })
      .catch(() => { if (requests.isLatest(requestId)) setError("error"); })
      .finally(() => { if (requests.isLatest(requestId)) setLoading(false); });
  };

  useDebouncedEffect(() => loadUsers(1, searchName, sortBy, roleFilter, tierFilter), [searchName, sortBy, roleFilter, tierFilter], 400);

  const applyRoleChange = async (user, newRole) => {
    setUpdatingRoleId(user.id);
    try {
      await updateUserRole(user.id, newRole);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, role: newRole } : u)));
      toast.success(t("admin.roleUpdated"));
    } catch (err) {
      toast.error(userFacingError(t, err, t("admin.roleUpdateError")));
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleRoleChange = (user, newRole) => {
    if (newRole === user.role) return;
    if (newRole === "superadmin") {
      setPendingAction({ kind: "grantSuperadmin", user, newRole });
      return;
    }
    applyRoleChange(user, newRole);
  };

  const shortDate = (date) => formatDate(date, i18n.language, { day: "numeric", month: "short", year: "numeric" });

  const tierStatus = (user) => {
    if (!user.isPremium) return t("admin.free");
    return isIndefinitePremium(user.premiumUntil)
      ? t("admin.premiumIndefinite")
      : t("admin.premiumUntil", { date: shortDate(user.premiumUntil) });
  };

  const handleTierChange = async (user, choice) => {
    const isRemoval = choice === REMOVE_PREMIUM;
    const months = isRemoval ? undefined : Number(choice.slice(GIFT_PREFIX.length)) || undefined;

    setUpdatingTierId(user.id);
    try {
      const updated = await updateUserTier(user.id, isRemoval ? "free" : "premium", months);
      setUsers((prev) => prev.map((u) => (
        u.id === user.id ? { ...u, isPremium: updated.isPremium, premiumUntil: updated.premiumUntil } : u
      )));
      toast.success(isRemoval && updated.isPremium
        ? t("admin.tierKeptPaid", { date: shortDate(updated.premiumUntil) })
        : t("admin.tierUpdated"));
    } catch (err) {
      toast.error(userFacingError(t, err, t("admin.tierUpdateError")));
    } finally {
      setUpdatingTierId(null);
    }
  };

  const confirmPendingAction = async () => {
    setConfirmingAction(true);
    try {
      if (pendingAction.kind === "delete") {
        await deleteUserById(pendingAction.user.id);
        toast.success(t("admin.userDeleted"), DELETION_TOAST_OPTIONS);
        const wasLastOfPage = users.length === 1 && page > 1;
        loadUsers(wasLastOfPage ? page - 1 : page);
      } else {
        await applyRoleChange(pendingAction.user, pendingAction.newRole);
      }
      setPendingAction(null);
    } catch (err) {
      toast.error(userFacingError(t, err, t("admin.deleteError")));
    } finally {
      setConfirmingAction(false);
    }
  };

  const closeNotice = () => {
    setNoticeUser(null);
    noticeForm.reset();
  };

  const submitNotice = async ({ message }) => {
    setSendingNotice(true);
    try {
      await sendAdminNotice(noticeUser.id, message);
      toast.success(t("admin.noticeSent"));
      closeNotice();
    } catch (err) {
      toast.error(userFacingError(t, err, t("admin.noticeSendError")));
    } finally {
      setSendingNotice(false);
    }
  };

  const isFiltered = Boolean(searchName || roleFilter || tierFilter);
  const clearFilters = () => {
    setSearchName("");
    setRoleFilter("");
    setTierFilter("");
  };

  if (error) {
    return <FeatureLoadState status={error} onRetry={() => loadUsers(page)} />;
  }

  const modalCopy = pendingAction?.kind === "delete"
    ? {
        title: t("admin.deleteConfirmTitle"),
        description: t("admin.deleteConfirmDesc", { username: pendingAction.user.username }),
      }
    : pendingAction
    ? {
        title: t("admin.grantSuperadminTitle"),
        description: t("admin.grantSuperadminDesc", { username: pendingAction.user.username }),
      }
    : null;

  return (
    <section className="internal-panel">
      <div className="internal-panel__filters internal-users__filters">
        <SearchInput value={searchName} onChange={setSearchName} placeholder={t("community.searchPlaceholder")} />
        <SelectMenu
          variant="compact"
          ariaLabel={t("community.sortAZ")}
          options={[
            { value: "username", label: t("community.sortAZ") },
            { value: "newest", label: t("admin.sortNewest") },
            { value: "itineraries", label: t("community.sortMostItineraries") },
          ]}
          value={sortBy}
          onChange={setSortBy}
        />
        <SelectMenu
          variant="compact"
          ariaLabel={t("admin.allRoles")}
          options={[
            { value: "", label: t("admin.allRoles") },
            ...ASSIGNABLE_ROLES.map((role) => ({ value: role, label: t(`admin.roleName.${role}`, role) })),
          ]}
          value={roleFilter}
          onChange={setRoleFilter}
        />
        <SelectMenu
          variant="compact"
          ariaLabel={t("admin.allTiers")}
          options={[
            { value: "", label: t("admin.allTiers") },
            { value: TIER_FILTER_PREMIUM, label: t("admin.premium") },
            { value: TIER_FILTER_FREE, label: t("admin.free") },
          ]}
          value={tierFilter}
          onChange={setTierFilter}
        />
      </div>

      {loading ? (
        <div className="internal-panel__list" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <div key={i} className="internal-users__row">
              <div className="skeleton internal-users__avatar" />
              <div className="internal-users__info">
                <div className="skeleton skeleton--text username" />
                <div className="skeleton skeleton--text trips" />
              </div>
              <div className="internal-users__selects">
                <div className="skeleton internal-users__select-skeleton" />
                <div className="skeleton internal-users__select-skeleton" />
              </div>
            </div>
          ))}
        </div>
      ) : users.length === 0 ? (
        <EmptyState Icon={IoPeopleOutline} text={t("admin.noUsers")}>
          {isFiltered && (
            <button type="button" className="btn btn--secondary" onClick={clearFilters}>{t("explore.clearFiltersLink")}</button>
          )}
        </EmptyState>
      ) : (
        <div className="internal-panel__list">
          {users.map((user) => {
            const manageable = canManage(user);
            const roleOptions = grantableRoles.includes(user.role)
              ? grantableRoles
              : [user.role, ...grantableRoles];
            const onlySuperadmin = !manageable && user.id !== currentUserId ? t("apiErrors.onlySuperadminActsOnStaff") : undefined;

            return (
              <div key={user.id} className="internal-users__row">
                <img
                  className="internal-users__avatar"
                  src={user.avatarUrl || generateAvatar(user.username)}
                  alt=""
                  onError={(e) => { e.currentTarget.src = generateAvatar(user.username); }}
                />
                <div className="internal-users__info">
                  <span className="internal-users__username">
                    {user.username}
                    {user.isPremium && <span className="internal-panel__tag">{tierStatus(user)}</span>}
                  </span>
                  <span className="internal-panel__meta">{user.email}</span>
                  <span className="internal-panel__meta">
                    {t("admin.joined", { date: shortDate(user.createdAt) })}
                    {" · "}
                    {t("admin.itinerariesCount", { count: user.totalItineraries })}
                  </span>
                </div>
                <div className="internal-users__selects">
                  <SelectMenu
                    variant="compact"
                    ariaLabel={user.username}
                    disabled={!manageable || updatingRoleId === user.id}
                    options={roleOptions.map((role) => ({ value: role, label: t(`admin.roleName.${role}`, role) }))}
                    value={user.role}
                    onChange={(role) => handleRoleChange(user, role)}
                  />
                  <SelectMenu
                    variant="compact"
                    ariaLabel={t("admin.premium")}
                    placeholder={tierStatus(user)}
                    disabled={updatingTierId === user.id}
                    options={[
                      ...GIFT_PREMIUM_MONTHS.map((months) => ({
                        value: `${GIFT_PREFIX}${months}`,
                        label: t("admin.giftPremiumMonths", { count: months }),
                      })),
                      { value: GIFT_PREFIX, label: t("admin.giftPremiumIndefinite") },
                      ...(user.isPremium ? [{ value: REMOVE_PREMIUM, label: t("admin.removePremium") }] : []),
                    ]}
                    value=""
                    onChange={(value) => handleTierChange(user, value)}
                  />
                </div>
                <div className="internal-users__actions">
                  <button
                    type="button"
                    className="internal-users__action"
                    onClick={() => setDetailUser(user)}
                    aria-label={t("admin.userDetailTitle", { username: user.username })}
                  >
                    <IoEyeOutline />
                  </button>
                  <button
                    type="button"
                    className="internal-users__action"
                    onClick={() => setNoticeUser(user)}
                    disabled={user.id === currentUserId}
                    aria-label={t("admin.sendNotice")}
                  >
                    <IoMailOutline />
                  </button>
                  <button
                    type="button"
                    className="internal-users__action internal-users__action--danger"
                    onClick={() => setPendingAction({ kind: "delete", user })}
                    disabled={!manageable}
                    title={onlySuperadmin}
                    aria-label={t("common.delete")}
                  >
                    <IoTrashOutline />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="internal-panel__more">
          <button type="button" className="btn btn--secondary btn--sm" disabled={page <= 1} onClick={() => loadUsers(page - 1)}>
            {t("admin.previous")}
          </button>
          <span className="internal-panel__meta">{t("admin.pageOf", { page, totalPages })}</span>
          <button type="button" className="btn btn--secondary btn--sm" disabled={page >= totalPages} onClick={() => loadUsers(page + 1)}>
            {t("admin.next")}
          </button>
        </div>
      )}

      <Modal
        isOpen={!!pendingAction}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmPendingAction}
        title={modalCopy?.title}
        description={modalCopy?.description}
        type="danger"
        loading={confirmingAction}
      />

      <UserDetailModal user={detailUser} onClose={() => setDetailUser(null)} />

      {noticeUser && (
        <Sheet
          title={t("admin.sendNoticeTitle", { username: noticeUser.username })}
          onClose={closeNotice}
          footer={(
            <button type="button" className="btn btn--primary" disabled={sendingNotice} aria-busy={sendingNotice} onClick={noticeForm.handleSubmit(submitNotice)}>
              {sendingNotice ? t("common.loading") : t("admin.sendNotice")}
            </button>
          )}
        >
          <TextAreaForm
            name="message"
            control={noticeForm.control}
            error={noticeForm.formState.errors.message}
            placeholder={t("admin.sendNoticePlaceholder")}
            maxLength={ADMIN_NOTICE_MAX_LENGTH}
          />
        </Sheet>
      )}
    </section>
  );
};

export default InternalUsers;
