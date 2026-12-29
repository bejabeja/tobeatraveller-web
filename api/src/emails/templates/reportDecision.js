import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { heading, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

// `outcome` is what the team decided: "removed", "dismissed" or "resolved".
export const reportDecisionTemplate = ({ username, targetType, outcome, language }) => {
    const copy = emailCopy(language);
    const text = copy.reportDecision;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader,
            content: [
                heading(text.headline(escapeHtml(username))),
                paragraph(text[outcome](copy.reportTargets[targetType])),
                paragraph(text.redress),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
