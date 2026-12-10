const WRITTEN_FIELDS = ['bestMoment', 'lessonLearned', 'memories', 'peopleMet'];

// A place and a date alone are not a page: saving one gave the "First page" badge for nothing.
export const hasSomethingOnThePage = (entry, photoCount) =>
    WRITTEN_FIELDS.some((field) => entry[field]?.trim()) || photoCount > 0;
