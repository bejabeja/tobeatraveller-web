import { describe, expect, it } from 'vitest';
import { nextCommentsOffset, withCommentsPage, withPostedComment } from '../../utils/commentPages.js';

const comment = (id) => ({ id });
const idsOf = (comments) => comments.map(({ id }) => id);

describe('comments by pages, with one just written', () => {
    // Regression: the one just written counted as loaded, so the next page started one too far on
    // and a comment was never shown.
    it('asks for the next page from the last one loaded, not counting it', () => {
        expect(nextCommentsOffset(withPostedComment([comment('a'), comment('b')], comment('mine')))).toBe(2);
    });

    it('keeps it at the end until its page arrives', () => {
        const comments = withPostedComment([comment('a')], comment('mine'));

        const withSecondPage = withCommentsPage(comments, [comment('b')]);
        expect(idsOf(withSecondPage)).toEqual(['a', 'b', 'mine']);

        const withLastPage = withCommentsPage(withSecondPage, [comment('c'), comment('mine'), comment('d')]);
        expect(idsOf(withLastPage)).toEqual(['a', 'b', 'c', 'mine', 'd']);
        expect(nextCommentsOffset(withLastPage)).toBe(5);
    });

    it('does not repeat one already loaded', () => {
        expect(idsOf(withCommentsPage([comment('a'), comment('b')], [comment('b'), comment('c')]))).toEqual(['a', 'b', 'c']);
    });
});
