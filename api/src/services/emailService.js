import config from '../config/config.js';
import { accountDeletedTemplate } from '../emails/templates/accountDeleted.js';
import { auditLogFailureTemplate } from '../emails/templates/auditLogFailure.js';
import { contactConfirmationTemplate } from '../emails/templates/contactConfirmation.js';
import { contentRemovedTemplate } from '../emails/templates/contentRemoved.js';
import { contentReinstatedTemplate } from '../emails/templates/contentReinstated.js';
import { contactTemplate } from '../emails/templates/contact.js';
import { googleLinkedTemplate } from '../emails/templates/googleLinked.js';
import { passwordChangedTemplate } from '../emails/templates/passwordChanged.js';
import { passwordResetTemplate } from '../emails/templates/passwordReset.js';
import { referralRewardTemplate } from '../emails/templates/referralReward.js';
import { reportDecisionTemplate } from '../emails/templates/reportDecision.js';
import { reportReceivedTemplate } from '../emails/templates/reportReceived.js';
import { verifyEmailTemplate } from '../emails/templates/verifyEmail.js';
import { trialEndedTemplate } from '../emails/templates/trialEnded.js';
import { trialEndingTemplate } from '../emails/templates/trialEnding.js';
import { welcomeTemplate } from '../emails/templates/welcome.js';
import { finishAfterResponse } from '../utils/afterResponse.js';
import { logger } from '../utils/logger.js';

export class EmailService {
    constructor() {
        this.apiKey = config.brevoApiKey;
        this.senderEmail = config.brevoSenderEmail;
        this.senderName = config.brevoSenderName;
        this.contactRecipientEmail = config.contactRecipientEmail;
    }

    // Most are sent without waiting for them, so as not to hold the answer.
    _send(email) {
        return finishAfterResponse(this._deliver(email));
    }

    async _deliver({ to, subject, html, replyTo }) {
        if (!this.apiKey) {
            logger.warn('[email] BREVO_API_KEY is not set, skipping email send');
            return;
        }

        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'accept': 'application/json',
                'api-key': this.apiKey,
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                sender: { name: this.senderName, email: this.senderEmail },
                to: [{ email: to }],
                subject,
                htmlContent: html,
                ...(replyTo ? { replyTo: { email: replyTo } } : {}),
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`[email] Brevo error ${response.status}: ${errorText}`);
        }
    }

    async sendWelcome({ username, email, verifyToken, language }) {
        const { subject, html } = welcomeTemplate({ username, verifyToken, language });
        // Whoever answers their first email from us is read by the team.
        await this._send({ to: email, subject, html, replyTo: this.contactRecipientEmail });
    }

    async sendContactNotification({ name, email, reason, subject, message, account }) {
        const { subject: emailSubject, html } = contactTemplate({ name, email, reason, subject, message, account });
        // Notification goes to the contact recipient (inbox), not the sender address
        await this._send({ to: this.contactRecipientEmail, subject: emailSubject, html, replyTo: email });
    }

    async sendContactConfirmation({ name, email, language }) {
        const { subject, html } = contactConfirmationTemplate({ name, language });
        await this._send({ to: email, subject, html, replyTo: this.contactRecipientEmail });
    }

    async sendVerifyEmail({ username, email, token, language }) {
        const { subject, html } = verifyEmailTemplate({ username, token, language });
        await this._send({ to: email, subject, html });
    }

    async sendPasswordReset({ email, token, language }) {
        const { subject, html } = passwordResetTemplate({ email, token, language });
        await this._send({ to: email, subject, html });
    }

    async sendPasswordChanged({ username, email, language }) {
        const { subject, html } = passwordChangedTemplate({ username, language });
        await this._send({ to: email, subject, html });
    }

    async sendGoogleLinked({ username, email, passwordRemoved, language }) {
        const { subject, html } = googleLinkedTemplate({ username, passwordRemoved, language });
        await this._send({ to: email, subject, html });
    }

    async sendAccountDeleted({ username, email, language }) {
        const { subject, html } = accountDeletedTemplate({ username, language });
        await this._send({ to: email, subject, html });
    }

    async sendTrialEnding({ username, email, endsAt, hasPaymentMethod, language }) {
        const { subject, html } = trialEndingTemplate({ username, endsAt, hasPaymentMethod, language });
        await this._send({ to: email, subject, html });
    }

    async sendTrialEnded({ username, email, language }) {
        const { subject, html } = trialEndedTemplate({ username, language });
        await this._send({ to: email, subject, html });
    }

    async sendReferralReward({ username, email, friendUsername, language }) {
        const { subject, html } = referralRewardTemplate({ username, friendUsername, language });
        await this._send({ to: email, subject, html });
    }

    // A reply goes to the team: the person can disagree with a decision by answering it.
    async sendReportReceived({ username, email, targetType, language }) {
        const { subject, html } = reportReceivedTemplate({ username, targetType, language });
        await this._send({ to: email, subject, html, replyTo: this.contactRecipientEmail });
    }

    async sendReportDecision({ username, email, targetType, outcome, language }) {
        const { subject, html } = reportDecisionTemplate({ username, targetType, outcome, language });
        await this._send({ to: email, subject, html, replyTo: this.contactRecipientEmail });
    }

    async sendContentRemoved({ username, email, targetType, reason, excerpt, language }) {
        const { subject, html } = contentRemovedTemplate({ username, targetType, reason, excerpt, language });
        await this._send({ to: email, subject, html, replyTo: this.contactRecipientEmail });
    }

    async sendContentReinstated({ username, email, targetType, excerpt, language }) {
        const { subject, html } = contentReinstatedTemplate({ username, targetType, excerpt, language });
        await this._send({ to: email, subject, html, replyTo: this.contactRecipientEmail });
    }

    async sendAuditLogFailureAlert({ to, action, errorMessage, occurredAt }) {
        const { subject, html } = auditLogFailureTemplate({ action, errorMessage, occurredAt });
        await this._send({ to, subject, html });
    }
}
