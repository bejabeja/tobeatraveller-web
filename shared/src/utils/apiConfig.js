let _apiUrl = '';

export const setApiUrl = (url) => {
  _apiUrl = url;
};

export const getApiUrl = () => _apiUrl;

// The language the app is shown in, so the API answers with the official routes in it.
// Accept-Language needs no CORS preflight, unlike a header of our own.
let _contentLanguage = '';

export const setContentLanguage = (language) => {
  _contentLanguage = language ?? '';
};

export const getContentLanguage = () => _contentLanguage;

export const contentLanguageHeaders = () => (_contentLanguage ? { 'Accept-Language': _contentLanguage } : {});
