import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { button, heading, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

export const passwordResetTemplate = ({ email, token, language }) => {
    const copy = emailCopy(language);
    const text = copy.passwordReset;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline),
                paragraph(text.intro(escapeHtml(email))),
                paragraph(text.expiry),
                button({ href: `${config.appUrl}/reset-password?token=${token}`, label: text.cta }),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
