import { formatCalendarDay } from '../formatLocale.js';

// The day the terms and the privacy policy last changed.
const LEGAL_LAST_UPDATED_DAY = '2026-12-19';

// That day as the reader says it ("19 de diciembre de 2026"), the same on every legal page.
export const legalLastUpdated = (language) => formatCalendarDay(LEGAL_LAST_UPDATED_DAY, language, { dateStyle: 'long' });
