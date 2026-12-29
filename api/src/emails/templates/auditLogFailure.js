import { escapeXml as escapeHtml } from '../../utils/xmlEscape.js';
import { box, details, heading, paragraph } from '../blocks.js';
import { layout } from '../layout.js';

export const auditLogFailureTemplate = ({ action, errorMessage, occurredAt }) => ({
    subject: 'Audit log write failed',
    html: layout({
        title: 'Audit log write failed',
        preheader: 'A write to the audit trail failed and needs attention',
        content: [
            heading('Audit log write failed'),
            paragraph(`An attempt to record the audit event <strong>${action}</strong> did not reach the database. This event is missing from the audit trail.`),
            box(details([['Occurred at', occurredAt], ['Error', escapeHtml(errorMessage)]])),
        ].join(''),
        footerNote: `You're getting this because you're a superadmin: the audit trail is a GDPR accountability requirement, so a write failure needs prompt attention. Check Sentry for the full stack trace.`,
    }),
});
