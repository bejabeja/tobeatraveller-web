import dotenv from 'dotenv';

dotenv.config();

const config = {
    port: process.env.PORT || 3000,
    sentryDsn: process.env.SENTRY_DSN,
    nodeEnv: process.env.NODE_ENV,
    databaseUrl: process.env.DATABASE_URL,
    jwtSecret: process.env.JWT_SECRET,
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
    originTwo: process.env.ORIGIN_TWO,

    dbHost: process.env.DB_HOST,
    dbUser: process.env.DB_USER,
    dbPassword: process.env.DB_PASSWORD,
    dbName: process.env.DB_NAME,
    dbPort: process.env.DB_PORT,

    brevoApiKey: process.env.BREVO_API_KEY,
    brevoSenderEmail: process.env.BREVO_SENDER_EMAIL || 'tobeatravellercompany@gmail.com',
    brevoSenderName: process.env.BREVO_SENDER_NAME || 'ToBeATraveller',
    contactRecipientEmail: process.env.CONTACT_RECIPIENT_EMAIL || process.env.BREVO_SENDER_EMAIL || 'tobeatravellercompany@gmail.com',
    appUrl: process.env.APP_URL || 'http://localhost:5173',

    googleClientId: process.env.GOOGLE_CLIENT_ID,
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,

    cronSecret: process.env.CRON_SECRET,

    expoAccessToken: process.env.EXPO_ACCESS_TOKEN,
    webPushPublicKey: process.env.WEB_PUSH_PUBLIC_KEY,
    webPushPrivateKey: process.env.WEB_PUSH_PRIVATE_KEY,

    stripeSecretKey: process.env.STRIPE_SECRET_KEY,
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    stripePriceIdMonthly: process.env.STRIPE_PRICE_ID_MONTHLY,
    stripePriceIdAnnual: process.env.STRIPE_PRICE_ID_ANNUAL,
    stripeAutomaticTax: process.env.STRIPE_AUTOMATIC_TAX === 'true',

    // To read the visits Vercel counts on the web; the team is only needed when the project is in one.
    vercelAnalyticsToken: process.env.VERCEL_ANALYTICS_TOKEN,
    vercelAnalyticsProjectId: process.env.VERCEL_ANALYTICS_PROJECT_ID,
    vercelAnalyticsTeamId: process.env.VERCEL_ANALYTICS_TEAM_ID,

    // Off while every tool is free for everyone; turn it on once Stripe is set up.
    billingEnabled: process.env.BILLING_ENABLED === 'true',
};

export default config;