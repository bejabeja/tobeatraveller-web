import config from '../config/config.js';
import { MUTED_ON_PAGE, PAGE_BACKGROUND as BG } from './brand.js';
import { emailCopy } from './copy.js';

const CARD    = '#ffffff';
const TEXT    = '#3A4349';
const EMAIL_WIDTH_PX = 560;
// The logo is a PNG, larger than it is shown: Gmail and Outlook show no SVG.
const LOGO_WIDTH_PX = 193;
const LOGO_HEIGHT_PX = 32;

// `language` defaults to the default one: the team's own emails (contact
// form, audit alerts) go without it.
export const layout = ({ title, preheader = '', content, footerNote, language }) => {
    const copy = emailCopy(language);
    return `
<!DOCTYPE html>
<html lang="${copy.language}" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${title}</title>
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
</head>
<body style="margin:0;padding:0;background-color:${BG};font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">

  ${preheader ? `<div style="display:none;font-size:1px;color:${BG};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${preheader}</div>` : ''}

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${BG};">
    <tr>
      <td align="center" style="padding:32px 12px;">
        <table role="presentation" width="${EMAIL_WIDTH_PX}" cellspacing="0" cellpadding="0" border="0" style="max-width:${EMAIL_WIDTH_PX}px;width:100%;">

          <!-- Logo -->
          <tr>
            <td style="padding:0 8px 16px;">
              <a href="${config.appUrl}" style="text-decoration:none;display:inline-block;">
                <img src="${config.appUrl}/logo.png" width="${LOGO_WIDTH_PX}" height="${LOGO_HEIGHT_PX}" alt="ToBeATraveller" style="display:block;border:0;color:${TEXT};font-size:18px;font-weight:700;" />
              </a>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background-color:${CARD};border-radius:16px;padding:28px 24px;color:${TEXT};font-size:16px;line-height:1.55;">
              ${content}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:16px 8px 0;font-size:12px;line-height:1.5;color:${MUTED_ON_PAGE};">
              <p style="margin:0 0 8px;">${footerNote}</p>
              <p style="margin:0;">
                ${copy.layout.rights(new Date().getFullYear())}
                <a href="${config.appUrl}/privacy-policy" style="color:${MUTED_ON_PAGE};">${copy.layout.privacy}</a> &middot;
                <a href="${config.appUrl}/contact" style="color:${MUTED_ON_PAGE};">${copy.layout.contact}</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};
