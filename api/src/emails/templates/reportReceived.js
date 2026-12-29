import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { heading, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

export const reportReceivedTemplate = ({ username, targetType, language }) => {
    const copy = emailCopy(language);
    const text = copy.reportReceived;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline(escapeHtml(username))),
                paragraph(text.intro(copy.reportTargets[targetType])),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
