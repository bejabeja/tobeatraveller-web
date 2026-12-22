import config from '../../config/config.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';
import { BRAND, MUTED } from '../brand.js';

// One row each, the icon beside the words: three columns are too narrow to read on a phone.
const feature = (emoji, title, desc) => `
  <tr>
    <td width="44" style="padding:10px 12px 10px 0;vertical-align:top;font-size:26px;line-height:1;">${emoji}</td>
    <td style="padding:10px 0;vertical-align:top;">
      <p style="margin:0 0 2px;font-size:15px;font-weight:700;color:#111827;">${title}</p>
      <p style="margin:0;font-size:14px;color:${MUTED};line-height:1.5;">${desc}</p>
    </td>
  </tr>
`;

const contactLink = (label) => `<a href="${config.appUrl}/contact" style="color:${BRAND};text-decoration:none;font-weight:600;">${label}</a>`;

const confirmBlock = (text, token) => `
              <!-- Confirm the address -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:28px;">
                <tr>
                  <td align="center" style="padding:20px;border:1px solid #e5e7eb;border-radius:10px;">
                    <p style="margin:0 0 14px;font-size:14px;color:#374151;line-height:1.6;">${text.verifyIntro}</p>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="border-radius:8px;background-color:${BRAND};">
                          <a href="${config.appUrl}/verify-email?token=${token}" target="_blank"
                             style="display:inline-block;padding:13px 28px;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:8px;">
                            ${text.verifyCta}
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
`;

export const welcomeTemplate = ({ username, verifyToken, language }) => {
    const copy = emailCopy(language);
    const text = copy.welcome;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader(username),
            content: `
              <!-- Headline -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:28px;">
                <tr>
                  <td>
                    <h1 style="margin:0 0 10px;font-size:26px;font-weight:800;color:#111827;line-height:1.2;">
                      ${text.headline(username)}
                    </h1>
                    <p style="margin:0;font-size:15px;color:${MUTED};line-height:1.6;">
                      ${text.intro}
                    </p>
                  </td>
                </tr>
              </table>

              ${verifyToken ? confirmBlock(text, verifyToken) : ''}

              <!-- Feature highlights -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
                     style="background-color:#f8fafc;border-radius:10px;margin-bottom:32px;">
                <tr>
                  <td style="padding:14px 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      ${text.features.map(({ emoji, title, description }) => feature(emoji, title, description)).join('')}
                    </table>
                  </td>
                </tr>
              </table>

              <!-- CTA -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:28px;">
                <tr>
                  <td align="center">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="border-radius:8px;background-color:${BRAND};">
                          <a href="${config.appUrl}/welcome" target="_blank"
                             style="display:inline-block;padding:15px 32px;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;border-radius:8px;letter-spacing:0.2px;">
                            ${text.cta}
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:14px;color:${MUTED};line-height:1.6;">
                ${text.questions(contactLink)}
              </p>
            `,
            footerNote: text.footer,
        }),
    };
};
