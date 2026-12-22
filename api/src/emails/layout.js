import config from '../config/config.js';
import { BRAND_ACCENT, BRAND_ACCENT_DARK, MUTED, PAGE_BACKGROUND as BG } from './brand.js';
import { emailCopy } from './copy.js';

const CARD    = '#ffffff';
const TEXT    = '#374151';
const BORDER  = '#e5e7eb';
// The logo of the header is the app icon as a PNG: Gmail and Outlook show no SVG.
const LOGO_SIZE_PX = 36;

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
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;">

          <!-- Card -->
          <tr>
            <td style="background-color:${CARD};border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">

              <!-- Header stripe -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="background-color:${BRAND_ACCENT};background:linear-gradient(135deg,${BRAND_ACCENT} 0%,${BRAND_ACCENT_DARK} 100%);padding:0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="padding:28px 40px 24px;text-align:center;">
                          <a href="${config.appUrl}" style="text-decoration:none;display:inline-block;">
                            <img src="${config.appUrl}/icon-192.png" width="${LOGO_SIZE_PX}" height="${LOGO_SIZE_PX}" alt="" style="display:block;margin:0 auto 10px;border:0;border-radius:8px;" />
                            <p style="margin:0;line-height:1;">
                              <span style="display:block;font-size:10px;font-weight:600;letter-spacing:3px;color:rgba(255,255,255,0.6);text-transform:uppercase;font-family:Arial,Helvetica,sans-serif;">TO BE A</span>
                              <span style="display:block;font-size:20px;font-weight:800;letter-spacing:-0.3px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;margin-top:3px;">TRAVELLER</span>
                            </p>
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Content -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:40px 40px 36px;color:${TEXT};font-size:15px;line-height:1.65;">
                    ${content}
                  </td>
                </tr>
              </table>

              <!-- Footer note -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:0 40px;">
                    <hr style="border:none;border-top:1px solid ${BORDER};margin:0;" />
                  </td>
                </tr>
                <tr>
                  <td style="padding:20px 40px;text-align:center;">
                    <p style="margin:0;font-size:13px;color:${MUTED};line-height:1.6;">${footerNote}</p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Bottom footer -->
          <tr>
            <td style="padding:24px 0 0;text-align:center;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" style="padding-bottom:10px;">
                    <a href="${config.appUrl}/explore" style="font-size:13px;color:${MUTED};text-decoration:none;margin:0 10px;">${copy.layout.explore}</a>
                    <a href="${config.appUrl}/community" style="font-size:13px;color:${MUTED};text-decoration:none;margin:0 10px;">${copy.layout.community}</a>
                    <a href="${config.appUrl}/privacy-policy" style="font-size:13px;color:${MUTED};text-decoration:none;margin:0 10px;">${copy.layout.privacy}</a>
                    <a href="${config.appUrl}/contact" style="font-size:13px;color:${MUTED};text-decoration:none;margin:0 10px;">${copy.layout.contact}</a>
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <p style="margin:0;font-size:12px;color:${MUTED};">${copy.layout.rights(new Date().getFullYear())}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};
