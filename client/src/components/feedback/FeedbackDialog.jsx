import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { FEEDBACK_KINDS, FEEDBACK_MESSAGE_MAX_LENGTH, feedbackMessageError, userFacingError } from "@tobeatraveller/shared";
import { sendFeedback } from "../../services/feedback";
import Modal from "../modal/Modal";
import "./FeedbackDialog.scss";

// "Help us improve": what fails, what they would like or what they do not like, straight to the
// team's panel. Only the path goes along, never the query, which can hold what someone searched.
const FeedbackDialog = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [kind, setKind] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const messageError = feedbackMessageError(message);

  const close = () => {
    setKind("");
    setMessage("");
    onClose();
  };

  const send = async () => {
    setSending(true);
    try {
      await sendFeedback({ kind, message, page: pathname });
      toast.success(t("feedback.sent"));
      close();
    } catch (error) {
      toast.error(userFacingError(t, error, t("feedback.sendError")));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      onConfirm={send}
      title={t("feedback.title")}
      description={t("feedback.intro")}
      confirmText={t("feedback.submit")}
      loading={sending}
      confirmDisabled={!kind || Boolean(messageError)}
    >
      <fieldset className="feedback-dialog__kinds">
        <legend>{t("feedback.kindLabel")}</legend>
        {Object.values(FEEDBACK_KINDS).map((value) => (
          <label key={value} className="feedback-dialog__kind">
            <input type="radio" name="feedback-kind" value={value} checked={kind === value} onChange={() => setKind(value)} />
            <span>{t(`feedback.kind.${value}`)}</span>
          </label>
        ))}
      </fieldset>
      <label className="feedback-dialog__message">
        <span>{t("feedback.messageLabel")}</span>
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={FEEDBACK_MESSAGE_MAX_LENGTH}
          placeholder={t("feedback.messagePlaceholder")}
          rows={5}
        />
        <small role="status" className="feedback-dialog__hint">{message && messageError ? t(messageError) : ""}</small>
      </label>
      <p className="feedback-dialog__note">{t("feedback.whatWeKeep")}</p>
    </Modal>
  );
};

export default FeedbackDialog;
