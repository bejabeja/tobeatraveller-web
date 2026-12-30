import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../../shared/src/locales/en.json';
import es from '../../shared/src/locales/es.json';
import ca from '../../shared/src/locales/ca.json';
import fr from '../../shared/src/locales/fr.json';
import it from '../../shared/src/locales/it.json';
import de from '../../shared/src/locales/de.json';
import { DEFAULT_APP_LANGUAGE, SUPPORTED_APP_LANGUAGES, setApiErrorTranslator, setContentLanguage } from '@tobeatraveller/shared';
import { readLanguagePreference, saveLanguagePreference } from './utils/languagePreference';

// expo-localization is native-only; fall back to navigator.language on web
let deviceLang = 'en';
try {
  // eslint-disable-next-line import/no-extraneous-dependencies
  const { getLocales } = require('expo-localization');
  deviceLang = getLocales()[0]?.languageCode ?? 'en';
} catch {
  if (typeof navigator !== 'undefined') {
    deviceLang = navigator.language?.split('-')[0] ?? 'en';
  }
}

// Before init, so the first language counts too: the API answers with the official routes in it.
i18n.on('languageChanged', setContentLanguage);

i18n
  .use(initReactI18next)
  .init({
    resources: { es: { translation: es }, en: { translation: en }, ca: { translation: ca }, fr: { translation: fr }, it: { translation: it }, de: { translation: de } },
    lng: deviceLang,
    fallbackLng: DEFAULT_APP_LANGUAGE,
    supportedLngs: SUPPORTED_APP_LANGUAGES,
    interpolation: { escapeValue: false },
  });

setApiErrorTranslator((key) => i18n.t(key));

// Opens in the language they chose last, if they did.
readLanguagePreference().then((stored) => {
  if (stored && stored !== i18n.language) i18n.changeLanguage(stored);
});

// Only a choice made in Settings is kept: the phone's own language is not a choice, and saving it would
// override the phone's language if they change it.
export const changeLanguage = (lang) => {
  saveLanguagePreference(lang);
  return i18n.changeLanguage(lang);
};
export default i18n;
