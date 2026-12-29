import { BOX_BACKGROUND, BRAND, ERROR_BACKGROUND, ERROR_TEXT, LINK, MUTED, TITLE } from './brand.js';

export const heading = (text) => `
              <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:${TITLE};line-height:1.25;">${text}</h1>`;

export const paragraph = (text) => `
              <p style="margin:0 0 16px;">${text}</p>`;

// One in each email: what we would like them to do next.
export const button = ({ href, label }) => `
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 4px;">
                <tr>
                  <td style="border-radius:12px;background-color:${BRAND};">
                    <a href="${href}" target="_blank"
                       style="display:inline-block;padding:14px 22px;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;border-radius:12px;">${label}</a>
                  </td>
                </tr>
              </table>`;

export const subheading = (text) => `
              <h2 style="margin:0 0 8px;font-size:16px;font-weight:700;color:${TITLE};line-height:1.35;">${text}</h2>`;

export const smallText = (text) => `
              <p style="margin:16px 0 0;font-size:13px;color:${MUTED};word-break:break-word;">${text}</p>`;

export const link = ({ href, label }) => `<a href="${href}" style="color:${LINK};font-weight:700;">${label}</a>`;

const filledBox = ({ background, style = '' }) => (content) => `
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px;">
                <tr>
                  <td style="background-color:${background};border-radius:12px;padding:16px;word-break:break-word;${style}">${content}</td>
                </tr>
              </table>`;

export const box = filledBox({ background: BOX_BACKGROUND });

// For what may mean that someone else got into the account.
export const warningBox = filledBox({ background: ERROR_BACKGROUND, style: `color:${ERROR_TEXT};` });

export const list = (items) => `
              <ul style="margin:0;padding:0 0 0 20px;">${items.map((item) => `
                <li style="margin:0 0 4px;">${item}</li>`).join('')}
              </ul>`;

// What was decided or what happened, point by point: pairs of a label and its text.
export const details = (rows) => rows
    .map(([label, text]) => `<strong style="color:${TITLE};">${label}</strong><br/>${text}`)
    .join('<br/><br/>');
