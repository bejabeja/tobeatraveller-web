import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { button, heading, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

export const trialEndedTemplate = ({ username, language }) => {
    const copy = emailCopy(language);
    const text = copy.trialEnded;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline),
                paragraph(text.intro(escapeHtml(username))),
                button({ href: `${config.appUrl}/subscription`, label: text.cta }),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
