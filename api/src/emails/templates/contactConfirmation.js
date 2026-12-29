import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { button, heading, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

export const contactConfirmationTemplate = ({ name, language }) => {
    const copy = emailCopy(language);
    const text = copy.contactConfirmation;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline(escapeHtml(name))),
                paragraph(text.intro),
                paragraph(text.whileYouWait),
                button({ href: `${config.appUrl}/explore`, label: text.cta }),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
