import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { box, button, heading, link, list, paragraph, subheading } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

export const accountDeletedTemplate = ({ username, language }) => {
    const copy = emailCopy(language);
    const text = copy.accountDeleted;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline),
                paragraph(text.intro(escapeHtml(username))),
                box(`${subheading(text.removedTitle)}${list(text.removed)}`),
                paragraph(text.comeBack),
                button({ href: `${config.appUrl}/register`, label: text.cta }),
            ].join(''),
            footerNote: text.footer(link({ href: `mailto:${config.contactRecipientEmail}`, label: config.contactRecipientEmail })),
        }),
    };
};
