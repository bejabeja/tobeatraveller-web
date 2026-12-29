import { accountDeletedTemplate } from '../emails/templates/accountDeleted.js';
import { auditLogFailureTemplate } from '../emails/templates/auditLogFailure.js';
import { contactTemplate } from '../emails/templates/contact.js';
import { contactConfirmationTemplate } from '../emails/templates/contactConfirmation.js';
import { contentReinstatedTemplate } from '../emails/templates/contentReinstated.js';
import { contentRemovedTemplate } from '../emails/templates/contentRemoved.js';
import { googleLinkedTemplate } from '../emails/templates/googleLinked.js';
import { passwordChangedTemplate } from '../emails/templates/passwordChanged.js';
import { passwordResetTemplate } from '../emails/templates/passwordReset.js';
import { referralRewardTemplate } from '../emails/templates/referralReward.js';
import { reportDecisionTemplate } from '../emails/templates/reportDecision.js';
import { reportReceivedTemplate } from '../emails/templates/reportReceived.js';
import { trialEndedTemplate } from '../emails/templates/trialEnded.js';
import { trialEndingTemplate } from '../emails/templates/trialEnding.js';
import { verifyEmailTemplate } from '../emails/templates/verifyEmail.js';
import { welcomeTemplate } from '../emails/templates/welcome.js';

// Invented on purpose: a preview never shows anyone's data, nor a token that works.
const USERNAME = 'traveller';
const EMAIL = 'traveller@example.com';
const TOKEN = 'preview';
const EXAMPLE_DATE = '2027-01-15T10:00:00.000Z';
const REPORTED_COMMENT = { username: USERNAME, targetType: 'comment', reason: 'spam', excerpt: 'Lorem ipsum dolor sit amet' };

// One per email, and one more for each version whose text changes: `template_version`.
const PREVIEWS = [
    { id: 'welcome', template: welcomeTemplate, data: { username: USERNAME, verifyToken: TOKEN } },
    { id: 'verifyEmail', template: verifyEmailTemplate, data: { username: USERNAME, token: TOKEN } },
    { id: 'passwordReset', template: passwordResetTemplate, data: { email: EMAIL, token: TOKEN } },
    { id: 'passwordChanged', template: passwordChangedTemplate, data: { username: USERNAME } },
    { id: 'googleLinked', template: googleLinkedTemplate, data: { username: USERNAME } },
    { id: 'googleLinked_passwordRemoved', template: googleLinkedTemplate, data: { username: USERNAME, passwordRemoved: true } },
    { id: 'trialEnding_withCard', template: trialEndingTemplate, data: { username: USERNAME, endsAt: EXAMPLE_DATE, hasPaymentMethod: true } },
    { id: 'trialEnding_noCard', template: trialEndingTemplate, data: { username: USERNAME, endsAt: EXAMPLE_DATE, hasPaymentMethod: false } },
    { id: 'trialEnded', template: trialEndedTemplate, data: { username: USERNAME } },
    { id: 'referralReward', template: referralRewardTemplate, data: { username: USERNAME, friendUsername: 'friend' } },
    { id: 'contactConfirmation', template: contactConfirmationTemplate, data: { name: USERNAME } },
    { id: 'reportReceived', template: reportReceivedTemplate, data: REPORTED_COMMENT },
    { id: 'reportDecision_removed', template: reportDecisionTemplate, data: { ...REPORTED_COMMENT, outcome: 'removed' } },
    { id: 'reportDecision_dismissed', template: reportDecisionTemplate, data: { ...REPORTED_COMMENT, outcome: 'dismissed' } },
    { id: 'reportDecision_resolved', template: reportDecisionTemplate, data: { ...REPORTED_COMMENT, outcome: 'resolved' } },
    { id: 'contentRemoved', template: contentRemovedTemplate, data: REPORTED_COMMENT },
    { id: 'contentReinstated', template: contentReinstatedTemplate, data: REPORTED_COMMENT },
    { id: 'accountDeleted', template: accountDeletedTemplate, data: { username: USERNAME } },
    {
        id: 'contact',
        template: contactTemplate,
        data: {
            name: USERNAME,
            email: EMAIL,
            reason: 'bug',
            subject: 'Example subject',
            message: 'Example message',
            account: { id: 'example-id', username: USERNAME, isPremium: false, subscriptionStatus: null, accountEmail: null },
        },
    },
    { id: 'auditLogFailure', template: auditLogFailureTemplate, data: { action: 'example.action', errorMessage: 'Example error', occurredAt: EXAMPLE_DATE } },
];

export class EmailPreviewService {
    getAll(language) {
        return PREVIEWS.map(({ id, template, data }) => {
            const { subject, html } = template({ ...data, language });
            return { id, subject, html };
        });
    }
}
