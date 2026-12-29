import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { PASSWORD_MIN_LENGTH, userFacingError } from "@tobeatraveller/shared";
import { PasswordInputForm } from "../../components/form/PasswordInputForm";
import Modal from "../../components/modal/Modal";
import Notice from "../../components/notice/Notice";
import { changePassword } from "../../services/users";
import { changePasswordSchema } from "../../utils/schemasValidation";

const ChangePasswordDialog = ({ onClose }) => {
  const { t } = useTranslation();
  const [serverError, setServerError] = useState(null);
  const { control, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const [currentPassword, newPassword] = watch(["currentPassword", "newPassword"]);

  const save = async (passwords) => {
    setServerError(null);
    try {
      await changePassword(passwords);
      toast.success(t("editProfile.passwordChanged"));
      onClose();
    } catch (error) {
      setServerError(userFacingError(t, error, t("errors.changePasswordFailed")));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      onConfirm={handleSubmit(save)}
      loading={isSubmitting}
      loadingText={t("editProfile.changingPassword")}
      confirmDisabled={!currentPassword || !newPassword}
      title={t("editProfile.changePasswordModal")}
      confirmText={t("editProfile.changePassword")}
    >
      <div className="settings__dialog">
        <PasswordInputForm name="currentPassword" label={t("editProfile.currentPasswordLabel")} control={control}
          error={errors.currentPassword} autoComplete="current-password" />
        <PasswordInputForm name="newPassword" label={t("editProfile.newPasswordLabel")} control={control}
          error={errors.newPassword} autoComplete="new-password" hint={t("errors.atLeastChars", { min: PASSWORD_MIN_LENGTH })} />
        {serverError && <Notice kind="error">{serverError}</Notice>}
      </div>
    </Modal>
  );
};

export default ChangePasswordDialog;
