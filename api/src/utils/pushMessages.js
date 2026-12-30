import { countryFlag } from './countryCodes.js';
import { DEFAULT_LANGUAGE } from './languages.js';
import { TRIP_REMINDER_DAYS_BEFORE } from './tripReminders.js';

const countryNameIn = (locale, code) => new Intl.DisplayNames([locale], { type: 'region', fallback: 'code' }).of(code);

// Only the actor and the itinerary title go into the message, never the
// comment text: pushes show up on the lock screen, where anyone holding the
// phone can read them.
const PUSH_MESSAGES = {
    en: {
        comment: ({ actorUsername, itineraryTitle }) => ({
            title: 'New comment',
            body: `${actorUsername} commented on "${itineraryTitle}"`,
        }),
        comment_reply: ({ actorUsername, itineraryTitle }) => ({
            title: 'New reply',
            body: `${actorUsername} replied to you on "${itineraryTitle}"`,
        }),
        like: ({ actorUsername, itineraryTitle }) => ({
            title: 'New like',
            body: `${actorUsername} liked "${itineraryTitle}"`,
        }),
        follow: ({ actorUsername }) => ({
            title: 'New follower',
            body: `${actorUsername} started following you`,
        }),
        referral_reward: ({ actorUsername }) => ({
            title: 'Referral reward',
            body: `You and ${actorUsername} earned 1 month of Premium`,
        }),
        badge_earned: () => ({
            title: 'New stamp',
            body: 'You earned a new stamp for your passport. Tap to see it and share it.',
        }),
        trip_packing: ({ itineraryTitle, remainingCount }) => ({
            title: `${itineraryTitle} starts in ${TRIP_REMINDER_DAYS_BEFORE} days`,
            body: remainingCount === 1 ? 'You have 1 thing left to pack.' : `You have ${remainingCount} things left to pack.`,
        }),
        recap_ready: () => ({
            title: 'Your year on the road is ready',
            body: 'Countries, nights in the van, stamps... See your year and share it.',
        }),
        country_stamp: ({ countryCode }) => ({
            title: 'New country in your passport',
            body: `${countryFlag(countryCode)} ${countryNameIn('en', countryCode)} is in your passport now. Tap to share it.`,
        }),
        // Badge names only exist in the apps' translations, so a badge isn't named.
        friend_stamp: ({ actorUsername, countryCode }) => (countryCode
            ? { title: 'New country', body: `${actorUsername} added ${countryFlag(countryCode)} ${countryNameIn('en', countryCode)} to their passport` }
            : { title: 'New stamp', body: `${actorUsername} earned a new stamp in their passport` }),
        // The body is the admin's own text verbatim, not a translated template.
        maintenance_due: ({ remainingCount }) => ({
            title: 'Van maintenance',
            body: remainingCount === 1 ? 'Something on your van is due soon or overdue.' : `${remainingCount} things on your van are due soon or overdue.`,
        }),
        admin_notice: ({ message }) => ({ title: 'Notice from the team', body: message }),
    },
    es: {
        comment: ({ actorUsername, itineraryTitle }) => ({
            title: 'Nuevo comentario',
            body: `${actorUsername} comentó en "${itineraryTitle}"`,
        }),
        comment_reply: ({ actorUsername, itineraryTitle }) => ({
            title: 'Nueva respuesta',
            body: `${actorUsername} te respondió en "${itineraryTitle}"`,
        }),
        like: ({ actorUsername, itineraryTitle }) => ({
            title: 'Nuevo me gusta',
            body: `A ${actorUsername} le gustó "${itineraryTitle}"`,
        }),
        follow: ({ actorUsername }) => ({
            title: 'Nuevo seguidor',
            body: `${actorUsername} empezó a seguirte`,
        }),
        referral_reward: ({ actorUsername }) => ({
            title: 'Recompensa por invitación',
            body: `${actorUsername} y tú habéis ganado 1 mes de Premium`,
        }),
        badge_earned: () => ({
            title: 'Nuevo sello',
            body: 'Has conseguido un sello nuevo en tu pasaporte. Tócalo para verlo y compartirlo.',
        }),
        trip_packing: ({ itineraryTitle, remainingCount }) => ({
            title: `${itineraryTitle} empieza en ${TRIP_REMINDER_DAYS_BEFORE} días`,
            body: remainingCount === 1 ? 'Te queda 1 cosa por preparar.' : `Te quedan ${remainingCount} cosas por preparar.`,
        }),
        recap_ready: () => ({
            title: 'Tu año en ruta ya está listo',
            body: 'Países, noches en la furgo, sellos... Descubre tu año y compártelo.',
        }),
        country_stamp: ({ countryCode }) => ({
            title: 'Nuevo país en tu pasaporte',
            body: `${countryFlag(countryCode)} ${countryNameIn('es', countryCode)} ya está en tu pasaporte. Tócalo para compartirlo.`,
        }),
        friend_stamp: ({ actorUsername, countryCode }) => (countryCode
            ? { title: 'Nuevo país', body: `${actorUsername} ha añadido ${countryFlag(countryCode)} ${countryNameIn('es', countryCode)} a su pasaporte` }
            : { title: 'Nuevo sello', body: `${actorUsername} ha conseguido un sello nuevo en su pasaporte` }),
        maintenance_due: ({ remainingCount }) => ({
            title: 'Mantenimiento de la furgo',
            body: remainingCount === 1 ? 'Tienes un mantenimiento de la furgo próximo o vencido.' : `Tienes ${remainingCount} mantenimientos de la furgo próximos o vencidos.`,
        }),
        admin_notice: ({ message }) => ({ title: 'Aviso del equipo', body: message }),
    },
    ca: {
        comment: ({ actorUsername, itineraryTitle }) => ({
            title: 'Comentari nou',
            body: `${actorUsername} ha comentat a "${itineraryTitle}"`,
        }),
        comment_reply: ({ actorUsername, itineraryTitle }) => ({
            title: 'Resposta nova',
            body: `${actorUsername} t'ha respost a "${itineraryTitle}"`,
        }),
        like: ({ actorUsername, itineraryTitle }) => ({
            title: "Nou m'agrada",
            body: `A ${actorUsername} li ha agradat "${itineraryTitle}"`,
        }),
        follow: ({ actorUsername }) => ({
            title: 'Seguidor nou',
            body: `${actorUsername} ha començat a seguir-te`,
        }),
        referral_reward: ({ actorUsername }) => ({
            title: 'Recompensa per convidar',
            body: `Tu i ${actorUsername} heu guanyat 1 mes de Premium`,
        }),
        badge_earned: () => ({
            title: 'Segell nou',
            body: 'Tens un segell nou al teu passaport. Toca per veure\'l i compartir-lo.',
        }),
        trip_packing: ({ itineraryTitle, remainingCount }) => ({
            title: `${itineraryTitle} comença d'aquí a ${TRIP_REMINDER_DAYS_BEFORE} dies`,
            body: remainingCount === 1 ? 'Et queda 1 cosa per preparar.' : `Et queden ${remainingCount} coses per preparar.`,
        }),
        recap_ready: () => ({
            title: 'El teu any en ruta ja està a punt',
            body: 'Països, nits a la furgo, segells... Mira el teu any i comparteix-lo.',
        }),
        country_stamp: ({ countryCode }) => ({
            title: 'Nou país al teu passaport',
            body: `${countryFlag(countryCode)} ${countryNameIn('ca', countryCode)} ja és al teu passaport. Toca per compartir-lo.`,
        }),
        friend_stamp: ({ actorUsername, countryCode }) => (countryCode
            ? { title: 'Nou país', body: `${actorUsername} ha afegit ${countryFlag(countryCode)} ${countryNameIn('ca', countryCode)} al seu passaport` }
            : { title: 'Segell nou', body: `${actorUsername} ha aconseguit un segell nou al seu passaport` }),
        maintenance_due: ({ remainingCount }) => ({
            title: 'Manteniment de la furgo',
            body: remainingCount === 1 ? 'Tens un manteniment de la furgo a punt de vèncer o vençut.' : `Tens ${remainingCount} manteniments de la furgo a punt de vèncer o vençuts.`,
        }),
        admin_notice: ({ message }) => ({ title: "Avís de l'equip", body: message }),
    },
    fr: {
        comment: ({ actorUsername, itineraryTitle }) => ({
            title: 'Nouveau commentaire',
            body: `${actorUsername} a commenté « ${itineraryTitle} »`,
        }),
        comment_reply: ({ actorUsername, itineraryTitle }) => ({
            title: 'Nouvelle réponse',
            body: `${actorUsername} t’a répondu sur « ${itineraryTitle} »`,
        }),
        like: ({ actorUsername, itineraryTitle }) => ({
            title: "Nouveau j'aime",
            body: `${actorUsername} a aimé « ${itineraryTitle} »`,
        }),
        follow: ({ actorUsername }) => ({
            title: 'Nouvel abonné',
            body: `${actorUsername} a commencé à te suivre`,
        }),
        referral_reward: ({ actorUsername }) => ({
            title: 'Récompense de parrainage',
            body: `${actorUsername} et toi avez gagné 1 mois de Premium`,
        }),
        badge_earned: () => ({
            title: 'Nouveau tampon',
            body: 'Tu as obtenu un nouveau tampon dans ton passeport. Touche pour le voir et le partager.',
        }),
        trip_packing: ({ itineraryTitle, remainingCount }) => ({
            title: `${itineraryTitle} commence dans ${TRIP_REMINDER_DAYS_BEFORE} jours`,
            body: remainingCount === 1 ? 'Il te reste 1 chose à préparer.' : `Il te reste ${remainingCount} choses à préparer.`,
        }),
        recap_ready: () => ({
            title: 'Ton année sur la route est prête',
            body: 'Pays, nuits en van, tampons... Découvre ton année et partage-la.',
        }),
        country_stamp: ({ countryCode }) => ({
            title: 'Nouveau pays dans ton passeport',
            body: `${countryFlag(countryCode)} ${countryNameIn('fr', countryCode)} est maintenant dans ton passeport. Touche pour le partager.`,
        }),
        friend_stamp: ({ actorUsername, countryCode }) => (countryCode
            ? { title: 'Nouveau pays', body: `${actorUsername} a ajouté ${countryFlag(countryCode)} ${countryNameIn('fr', countryCode)} à son passeport` }
            : { title: 'Nouveau tampon', body: `${actorUsername} a obtenu un nouveau tampon dans son passeport` }),
        maintenance_due: ({ remainingCount }) => ({
            title: 'Entretien du van',
            body: remainingCount === 1 ? 'Un entretien de ton van arrive bientôt ou est dépassé.' : `${remainingCount} entretiens de ton van arrivent bientôt ou sont dépassés.`,
        }),
        admin_notice: ({ message }) => ({ title: "Message de l'équipe", body: message }),
    },
    it: {
        comment: ({ actorUsername, itineraryTitle }) => ({
            title: 'Nuovo commento',
            body: `${actorUsername} ha commentato "${itineraryTitle}"`,
        }),
        comment_reply: ({ actorUsername, itineraryTitle }) => ({
            title: 'Nuova risposta',
            body: `${actorUsername} ti ha risposto in "${itineraryTitle}"`,
        }),
        like: ({ actorUsername, itineraryTitle }) => ({
            title: 'Nuovo mi piace',
            body: `A ${actorUsername} piace "${itineraryTitle}"`,
        }),
        follow: ({ actorUsername }) => ({
            title: 'Nuovo follower',
            body: `${actorUsername} ha iniziato a seguirti`,
        }),
        referral_reward: ({ actorUsername }) => ({
            title: 'Premio per invito',
            body: `Tu e ${actorUsername} avete ottenuto 1 mese di Premium`,
        }),
        badge_earned: () => ({
            title: 'Nuovo timbro',
            body: 'Hai ottenuto un nuovo timbro nel tuo passaporto. Tocca per vederlo e condividerlo.',
        }),
        trip_packing: ({ itineraryTitle, remainingCount }) => ({
            title: `${itineraryTitle} inizia tra ${TRIP_REMINDER_DAYS_BEFORE} giorni`,
            body: remainingCount === 1 ? 'Ti resta 1 cosa da preparare.' : `Ti restano ${remainingCount} cose da preparare.`,
        }),
        recap_ready: () => ({
            title: 'Il tuo anno in viaggio è pronto',
            body: 'Paesi, notti in van, timbri... Scopri il tuo anno e condividilo.',
        }),
        country_stamp: ({ countryCode }) => ({
            title: 'Nuovo paese nel tuo passaporto',
            body: `${countryFlag(countryCode)} ${countryNameIn('it', countryCode)} è ora nel tuo passaporto. Tocca per condividerlo.`,
        }),
        friend_stamp: ({ actorUsername, countryCode }) => (countryCode
            ? { title: 'Nuovo paese', body: `${actorUsername} ha aggiunto ${countryFlag(countryCode)} ${countryNameIn('it', countryCode)} al suo passaporto` }
            : { title: 'Nuovo timbro', body: `${actorUsername} ha ottenuto un nuovo timbro nel suo passaporto` }),
        maintenance_due: ({ remainingCount }) => ({
            title: 'Manutenzione del van',
            body: remainingCount === 1 ? 'Hai una manutenzione del van in scadenza o scaduta.' : `Hai ${remainingCount} manutenzioni del van in scadenza o scadute.`,
        }),
        admin_notice: ({ message }) => ({ title: 'Avviso dal team', body: message }),
    },
    de: {
        comment: ({ actorUsername, itineraryTitle }) => ({
            title: 'Neuer Kommentar',
            body: `${actorUsername} hat „${itineraryTitle}“ kommentiert`,
        }),
        comment_reply: ({ actorUsername, itineraryTitle }) => ({
            title: 'Neue Antwort',
            body: `${actorUsername} hat dir bei „${itineraryTitle}“ geantwortet`,
        }),
        like: ({ actorUsername, itineraryTitle }) => ({
            title: 'Neues Like',
            body: `${actorUsername} gefällt „${itineraryTitle}“`,
        }),
        follow: ({ actorUsername }) => ({
            title: 'Neuer Follower',
            body: `${actorUsername} folgt dir jetzt`,
        }),
        referral_reward: ({ actorUsername }) => ({
            title: 'Einladungsprämie',
            body: `Du und ${actorUsername} habt 1 Monat Premium bekommen`,
        }),
        badge_earned: () => ({
            title: 'Neuer Stempel',
            body: 'Du hast einen neuen Stempel in deinem Pass. Tippe, um ihn anzusehen und zu teilen.',
        }),
        trip_packing: ({ itineraryTitle, remainingCount }) => ({
            title: `${itineraryTitle} beginnt in ${TRIP_REMINDER_DAYS_BEFORE} Tagen`,
            body: remainingCount === 1 ? 'Dir bleibt 1 Sache zu packen.' : `Dir bleiben ${remainingCount} Sachen zu packen.`,
        }),
        recap_ready: () => ({
            title: 'Dein Jahr unterwegs ist fertig',
            body: 'Länder, Nächte im Van, Stempel... Sieh dir dein Jahr an und teile es.',
        }),
        country_stamp: ({ countryCode }) => ({
            title: 'Neues Land in deinem Pass',
            body: `${countryFlag(countryCode)} ${countryNameIn('de', countryCode)} ist jetzt in deinem Pass. Tippe, um es zu teilen.`,
        }),
        friend_stamp: ({ actorUsername, countryCode }) => (countryCode
            ? { title: 'Neues Land', body: `${actorUsername} hat jetzt ${countryFlag(countryCode)} ${countryNameIn('de', countryCode)} im Pass` }
            : { title: 'Neuer Stempel', body: `${actorUsername} hat einen neuen Stempel im Pass bekommen` }),
        maintenance_due: ({ remainingCount }) => ({
            title: 'Wartung am Van',
            body: remainingCount === 1 ? 'Eine Wartung an deinem Van ist bald fällig oder überfällig.' : `${remainingCount} Wartungen an deinem Van sind bald fällig oder überfällig.`,
        }),
        admin_notice: ({ message }) => ({ title: 'Mitteilung vom Team', body: message }),
    },
};

export const buildPushMessage = (type, locale, context) => {
    const messages = PUSH_MESSAGES[locale] ?? PUSH_MESSAGES[DEFAULT_LANGUAGE];
    return messages[type]?.(context) ?? null;
};
