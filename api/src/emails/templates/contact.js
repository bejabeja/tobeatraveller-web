import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { box, heading, link, subheading } from '../blocks.js';
import { MUTED, WARNING } from '../brand.js';
import { layout } from '../layout.js';

const REASON_LABELS = {
    payment: 'Payment',
    account: 'Account',
    bug: 'Bug',
    idea: 'Idea',
    feedback: 'Feedback',
    other: 'Other',
};

const planDescription = ({ isPremium, subscriptionStatus }) => {
    const plan = isPremium ? 'Premium' : 'Free';
    return subscriptionStatus ? `${plan} (subscription ${subscriptionStatus})` : plan;
};

const accountFields = (account) => {
    if (!account) {
        return metaField('Account', 'No session (anonymous)');
    }
    return [
        metaField('Account', `<strong>@${escapeHtml(account.username)}</strong> <span style="font-size:12px;color:${MUTED};">${escapeHtml(account.id)}</span>`),
        metaField('Plan', escapeHtml(planDescription(account))),
        account.accountEmail
            ? metaField('Note', `<span style="color:${WARNING};">The email typed differs from the account's (${escapeHtml(account.accountEmail)}).</span>`)
            : '',
    ].join('');
};

const metaField = (label, valueHtml) => `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:14px;">
    <tr>
      <td style="width:80px;vertical-align:top;padding-top:2px;">
        <span style="font-size:13px;color:${MUTED};">${label}</span>
      </td>
      <td style="vertical-align:top;">${valueHtml}</td>
    </tr>
  </table>
`;

export const contactTemplate = ({ name: rawName, email: rawEmail, reason, subject: rawSubject, message: rawMessage, account = null }) => {
    const name = escapeHtml(rawName);
    const email = escapeHtml(rawEmail);
    const subject = escapeHtml(rawSubject);
    const message = escapeHtml(rawMessage);
    return {
        subject: `[Contact] [${REASON_LABELS[reason]}] ${rawSubject}`,
        html: layout({
            title: 'New Contact Message',
            preheader: `New message from ${name}: ${subject}`,
            content: [
                heading(subject),
                box([
                    metaField('From', `<strong>${name}</strong>`),
                    metaField('Email', link({ href: `mailto:${email}`, label: email })),
                    metaField('Reason', REASON_LABELS[reason]),
                    accountFields(account),
                ].join('')),
                subheading('Message'),
                `<p style="margin:0;white-space:pre-wrap;">${message}</p>`,
            ].join(''),
            footerNote: `Hit reply to respond directly to ${name} at ${link({ href: `mailto:${email}`, label: email })}.`,
        }),
    };
};
