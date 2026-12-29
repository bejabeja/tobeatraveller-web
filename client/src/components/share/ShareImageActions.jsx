import toast from "react-hot-toast";
import { IoDownloadOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { PASSPORT_SHARE_METHODS } from "../../utils/analyticsEvents";
import { inAppBrowserName } from "../../utils/inAppBrowser";
import { canShareImages, copyLink, downloadImage, isDesktop } from "../../utils/shareImage";
import PhoneQrCode from "./PhoneQrCode";
import "./ShareImageActions.scss";

// Share a generated story image, with its link, through the system share
// sheet where the browser can share files; otherwise the link, to copy,
// with the image to download for a story. `onShared(method)` is told how
// it went out, for analytics. `phoneUrl`, where there is one, opens the same
// sharing on the phone: a computer shows it as a QR code to scan. With
// `imageFirst` a computer offers the image before the link.
const ShareImageActions = ({ blob, previewUrl, url, fileName, shareText, shareLabel, loading, onShared, phoneUrl = null, imageFirst = false }) => {
  const { t } = useTranslation();
  const desktop = isDesktop();
  const showQrCode = desktop && Boolean(phoneUrl);
  const storyHint = showQrCode ? "passport.downloadImageHintQr" : desktop ? "passport.downloadImageHintDesktop" : "passport.downloadImageHint";
  const file = blob ? new File([blob], fileName, { type: "image/png" }) : null;
  const canShareFile = canShareImages(fileName);
  const inAppBrowser = canShareFile ? null : inAppBrowserName();

  const handleShare = async () => {
    // An Instagram story drops the text, so the link is also copied, ready
    // to paste into a link sticker.
    const copied = copyLink(url);
    try {
      await navigator.share({ files: [file], text: `${shareText} ${url}` });
      onShared(PASSPORT_SHARE_METHODS.SHARE_SHEET);
      if (await copied) toast.success(t("passport.linkCopied"));
    } catch (shareError) {
      // Closing the share sheet without picking an app is not an error.
      if (shareError.name !== "AbortError") toast.error(t("passport.shareError"));
    }
  };

  const handleDownload = () => {
    downloadImage(previewUrl, fileName);
    onShared(PASSPORT_SHARE_METHODS.DOWNLOAD);
  };

  const handleCopy = async () => {
    if (!await copyLink(url)) return;
    toast.success(t("passport.linkCopiedPlain"));
    onShared(PASSPORT_SHARE_METHODS.COPY_LINK);
  };

  if (imageFirst && desktop && !canShareFile) {
    return (
      <div className="share-actions share-actions--stacked">
        <button type="button" className="btn btn--primary" onClick={handleDownload} disabled={!previewUrl || loading}>
          {t("passport.downloadImage")}
        </button>
        <button type="button" className="btn btn--secondary" onClick={handleCopy} disabled={!url}>
          {t("passport.copyLink")}
        </button>
      </div>
    );
  }

  return (
    <div className="share-actions">
      {canShareFile ? (
        <div className="share-actions__buttons">
          <button type="button" className="btn btn--primary share-actions__share" onClick={handleShare} disabled={!file || loading}>
            {shareLabel ?? t("passport.shareImage")}
          </button>
          <button
            type="button"
            className="btn btn--secondary share-actions__save"
            onClick={handleDownload}
            disabled={!previewUrl || loading}
            aria-label={t("passport.downloadImage")}
            title={t("passport.downloadImage")}
          >
            <IoDownloadOutline aria-hidden="true" />
          </button>
        </div>
      ) : (
        // Without a share sheet (most desktop browsers) it is the link that
        // goes out; the image, for a story, is posted from the phone.
        <div className="share-actions__link">
          {inAppBrowser && (
            <p className="share-actions__in-app" role="note">{t("passport.inAppBrowserHint", { app: inAppBrowser })}</p>
          )}
          <div className="share-actions__link-row">
            <input
              className="share-actions__link-input"
              value={url ?? ""}
              readOnly
              onFocus={(event) => event.target.select()}
              aria-label={t("passport.linkLabel")}
            />
            <button
              type="button"
              className="btn btn--primary share-actions__copy"
              onClick={handleCopy}
            >
              {t("passport.copyLink")}
            </button>
          </div>
          <div className="share-actions__story">
            {showQrCode && <PhoneQrCode url={phoneUrl} label={t("passport.phoneQrLabel")} />}
            <div className={`share-actions__story-body${showQrCode ? " share-actions__story-body--stacked" : ""}`}>
              <p className="share-actions__hint">{t(storyHint)}</p>
              <button
                type="button"
                className="btn btn--link share-actions__download"
                onClick={handleDownload}
                disabled={!previewUrl || loading}
              >
                {t("passport.downloadImage")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShareImageActions;
