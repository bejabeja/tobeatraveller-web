import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { heading, link, paragraph, warningBox } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

const mailto = `mailto:${config.contactRecipientEmail}`;

export const passwordChangedTemplate = ({ username, language }) => {
    const copy = emailCopy(language);
    const text = copy.passwordChanged;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline),
                paragraph(`${text.intro(escapeHtml(username))} ${text.sessionsEnded}`),
                warningBox([
                    text.warning(link({ href: mailto, label: config.contactRecipientEmail })),
                    text.recover((label) => link({ href: `${config.appUrl}/forgot-password`, label })),
                ].join('<br/><br/>')),
            ].join(''),
            footerNote: text.footer((label) => link({ href: mailto, label })),
        }),
    };
};
