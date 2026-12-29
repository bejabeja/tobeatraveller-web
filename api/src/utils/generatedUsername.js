import crypto from 'crypto';

const FALLBACK_NAME = 'viajero';
const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 20;
const FIRST_NUMBER = 100000;
const LAST_NUMBER = 999999;

const firstWordInPlainLetters = (name) => (name ?? '')
    .trim()
    .split(/\s+/)[0]
    .normalize('NFD')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase()
    .slice(0, NAME_MAX_LENGTH);

// The username of whoever signs up without choosing one, which they can change later. Made from
// their given name when they have said it, never from their email: it is public.
export const generatedUsername = (name) => {
    const givenName = firstWordInPlainLetters(name);
    const start = givenName.length >= NAME_MIN_LENGTH ? givenName : FALLBACK_NAME;
    return `${start}_${crypto.randomInt(FIRST_NUMBER, LAST_NUMBER + 1)}`;
};
