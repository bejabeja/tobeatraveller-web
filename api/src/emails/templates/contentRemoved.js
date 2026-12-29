import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { box, details, heading, link, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

// What the law asks to tell a person whose content was removed: what, why, how it
// was decided (by a person, not automatically), the rule behind it and what they can
// do about it (article 17 of the Digital Services Act).
export const contentRemovedTemplate = ({ username, targetType, reason, excerpt, language }) => {
    const copy = emailCopy(language);
    const text = copy.contentRemoved;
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
                    [text.restrictionLabel, text.restriction[targetType]],
                    [text.reasonLabel, copy.reportReasons[reason]],
                    [text.groundLabel, link({ href: `${config.appUrl}/terms`, label: text.ground })],
                    [text.howLabel, text.how],
                ])),
                paragraph(text.redress),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
