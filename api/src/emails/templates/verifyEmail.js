import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { button, heading, link, paragraph, smallText } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

export const verifyEmailTemplate = ({ username, token, language }) => {
    const copy = emailCopy(language);
    const text = copy.verifyEmail;
    const verifyUrl = `${config.appUrl}/verify-email?token=${token}`;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline),
                paragraph(text.intro(escapeHtml(username))),
                paragraph(text.expiry),
                button({ href: verifyUrl, label: text.cta }),
                smallText(`${text.fallback}<br/>${link({ href: verifyUrl, label: verifyUrl })}`),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
