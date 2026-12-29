import config from '../../config/config.js';
import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { button, heading, paragraph } from '../blocks.js';
import { emailCopy } from '../copy.js';
import { layout } from '../layout.js';

export const trialEndingTemplate = ({ username, endsAt, hasPaymentMethod, language }) => {
    const copy = emailCopy(language);
    const text = copy.trialEnding;
    const date = new Intl.DateTimeFormat(copy.language, { dateStyle: 'long' }).format(new Date(endsAt));
    return {
        subject: text.subject,
        html: layout({
            language: copy.language,
            title: text.title,
            preheader: text.preheader(date),
            content: [
                heading(text.headline(date)),
                paragraph((hasPaymentMethod ? text.introWithCard : text.introNoCard)(escapeHtml(username))),
                button({ href: `${config.appUrl}/subscription`, label: hasPaymentMethod ? text.ctaWithCard : text.ctaNoCard }),
            ].join(''),
            footerNote: text.footer,
        }),
    };
};
