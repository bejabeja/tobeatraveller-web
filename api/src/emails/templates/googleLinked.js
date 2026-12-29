import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { heading, link, paragraph, warningBox } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

const mailto = `mailto:${config.contactRecipientEmail}`;

// `passwordRemoved`: the account's email was not confirmed, so its password stopped working.
export const googleLinkedTemplate = ({ username, passwordRemoved = false, language }) => {
    const copy = emailCopy(language);
    const text = copy.googleLinked;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline),
                paragraph(text.intro(escapeHtml(username))),
                passwordRemoved ? paragraph(text.passwordRemoved) : '',
                warningBox(text.warning(link({ href: mailto, label: config.contactRecipientEmail }))),
            ].join(''),
            footerNote: text.footer((label) => link({ href: mailto, label })),
        }),
    };
};
