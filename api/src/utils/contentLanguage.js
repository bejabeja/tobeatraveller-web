import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from './languages.js';

// The apps send the language they are shown in as Accept-Language; without one it is the default.
export const contentLanguageOf = (req) => req.acceptsLanguages(SUPPORTED_LANGUAGES) || DEFAULT_LANGUAGE;
