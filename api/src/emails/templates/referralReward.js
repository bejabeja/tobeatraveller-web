import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { button, heading, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

export const referralRewardTemplate = ({ username, friendUsername, language }) => {
    const copy = emailCopy(language);
    const text = copy.referralReward;
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader(escapeHtml(friendUsername)),
            content: [
                heading(text.headline),
                paragraph(text.intro(escapeHtml(username), escapeHtml(friendUsername))),
                button({ href: `${config.appUrl}/invite`, label: text.cta }),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
