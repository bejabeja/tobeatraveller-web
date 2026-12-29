import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { button, heading, link, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

const confirmLinkTo = (token) => (label) => link({ href: `${config.appUrl}/verify-email?token=${token}`, label });

export const welcomeTemplate = ({ username, verifyToken, language }) => {
    const copy = emailCopy(language);
    const text = copy.welcome;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader(escapeHtml(username)),
            content: [
                heading(text.headline(escapeHtml(username))),
                paragraph(config.billingEnabled ? text.ready : text.readyInBeta),
                paragraph(text.firstStep),
                verifyToken ? paragraph(text.confirm(confirmLinkTo(verifyToken))) : '',
                button({ href: `${config.appUrl}/create-itinerary`, label: text.cta }),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
