import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { changeUnverifiedEmail, userFacingError } from "@tobeatraveller/shared";
import { InputForm } from "../../components/form/InputForm";
import { PasswordInputForm } from "../../components/form/PasswordInputForm";
import Modal from "../../components/modal/Modal";
import Notice from "../../components/notice/Notice";
import { setUserInfo } from "../../store/user/userInfoActions";

const ChangeEmailDialog = ({ userId, onClose }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [serverError, setServerError] = useState(null);
  const { control, handleSubmit, watch, formState: { isSubmitting } } = useForm({ defaultValues: { newEmail: "", currentPassword: "" } });
  const [newEmail, currentPassword] = watch(["newEmail", "currentPassword"]);

  const save = async (fields) => {
    setServerError(null);
    try {
      const email = fields.newEmail.trim();
      await changeUnverifiedEmail({ email, currentPassword: fields.currentPassword });
      dispatch(setUserInfo(userId));
      toast.success(t("emailVerification.changed", { email }));
      onClose();
    } catch (error) {
      setServerError(userFacingError(t, error, t("errors.somethingWrong")));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      onConfirm={handleSubmit(save)}
      loading={isSubmitting}
      loadingText={t("emailVerification.saving")}
      confirmDisabled={!newEmail.trim() || !currentPassword}
      title={t("emailVerification.changeTitle")}
      description={t("emailVerification.changeDesc")}
      confirmText={t("emailVerification.save")}
    >
      <div className="settings__dialog">
        <InputForm name="newEmail" type="email" label={t("emailVerification.newEmailLabel")} control={control} autoComplete="email" />
        <PasswordInputForm name="currentPassword" label={t("emailVerification.passwordLabel")} control={control} autoComplete="current-password" />
        {serverError && <Notice kind="error">{serverError}</Notice>}
      </div>
    </Modal>
  );
};

export default ChangeEmailDialog;
