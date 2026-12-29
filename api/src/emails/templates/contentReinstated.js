import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { box, details, heading, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

// The other half of the removal notice: when the team looks again and gives content back, its
// author is told, with no mention of who reported it.
export const contentReinstatedTemplate = ({ username, targetType, excerpt, language }) => {
    const copy = emailCopy(language);
    const text = copy.contentReinstated;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline(escapeHtml(username))),
                paragraph(text.intro(copy.reportTargets[targetType])),
                box(details([
                    [text.contentLabel, escapeHtml(excerpt ?? '')],
                    [text.restorationLabel, text.restoration[targetType]],
                ])),
                paragraph(text.sorry),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
