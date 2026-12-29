import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '../../errors/AuthError.js';
import { ForbiddenError } from '../../errors/ForbiddenError.js';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { CommentsService } from '../../services/commentsService.js';

const makeItinerary = (overrides = {}) => ({
    id: 'itin-1',
    userId: 'owner-1',
    isPublic: true,
    ...overrides,
});

describe('CommentsService', () => {
    let service;
    let commentsRepository;
    let itineraryRepository;
    let notificationsService;

    beforeEach(() => {
        commentsRepository = {
            addComment: vi.fn().mockResolvedValue({ id: 'comment-1', toDTO: () => ({ id: 'comment-1' }) }),
            getCommentsByItinerary: vi.fn().mockResolvedValue([{ toDTO: () => ({ id: 'comment-1' }) }]),
            countByItinerary: vi.fn().mockResolvedValue(120),
            getCommentById: vi.fn(),
            deleteComment: vi.fn().mockResolvedValue(),
            findCommenterId: vi.fn().mockResolvedValue(null),
        };
        itineraryRepository = { findById: vi.fn() };
        notificationsService = { createNotification: vi.fn().mockResolvedValue() };
        service = new CommentsService(commentsRepository, {}, notificationsService, itineraryRepository);
    });

    describe('getCommentsPageByItinerary()', () => {
        beforeEach(() => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: true }));
        });

        it('lists the comments for the viewer, so those of someone blocked with them stay out', async () => {
            await service.getCommentsPageByItinerary('itin-1', 'viewer-1', { limit: 50, offset: 0 });

            expect(commentsRepository.getCommentsByItinerary).toHaveBeenCalledWith('itin-1', { limit: 50, offset: 0, viewerId: 'viewer-1' });
            expect(commentsRepository.countByItinerary).toHaveBeenCalledWith('itin-1', 'viewer-1');
        });

        it('returns the slice asked for with the total, so the client knows if there are more', async () => {
            const result = await service.getCommentsPageByItinerary('itin-1', undefined, { limit: 50, offset: 50 });

            expect(commentsRepository.getCommentsByItinerary).toHaveBeenCalledWith('itin-1', { limit: 50, offset: 50 });
            expect(result).toEqual({ comments: [{ id: 'comment-1' }], totalCount: 120 });
        });

        it('returns the page of a private itinerary to its owner', async () => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false }));

            await expect(service.getCommentsPageByItinerary('itin-1', 'owner-1', { limit: 50, offset: 0 })).resolves.toMatchObject({ totalCount: 120 });
        });

        it('keeps a private itinerary private, page by page', async () => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false }));

            await expect(service.getCommentsPageByItinerary('itin-1', 'someone-else', { limit: 50, offset: 0 })).rejects.toThrow(NotFoundError);
            expect(commentsRepository.getCommentsByItinerary).not.toHaveBeenCalled();
            expect(commentsRepository.countByItinerary).not.toHaveBeenCalled();
        });
    });

    describe('addComment()', () => {
        it('adds a comment to a public itinerary and notifies the owner', async () => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: true }));

            await service.addComment('commenter-1', 'itin-1', 'Nice trip!');

            expect(commentsRepository.addComment).toHaveBeenCalledWith('commenter-1', 'itin-1', 'Nice trip!');
            expect(notificationsService.createNotification).toHaveBeenCalled();
        });

        it('does not let someone comment on the trip of a person they are blocked with', async () => {
            const blocksRepository = { isBlockedEitherWay: vi.fn().mockResolvedValue(true) };
            service = new CommentsService(commentsRepository, {}, notificationsService, itineraryRepository, blocksRepository);
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: true, userId: 'owner-1' }));

            await expect(service.addComment('commenter-1', 'itin-1', 'hi')).rejects.toBeInstanceOf(ForbiddenError);

            expect(blocksRepository.isBlockedEitherWay).toHaveBeenCalledWith('commenter-1', 'owner-1');
            expect(commentsRepository.addComment).not.toHaveBeenCalled();
        });

        it('throws NotFoundError when commenting on a private itinerary you do not own', async () => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false }));

            await expect(service.addComment('someone-else', 'itin-1', 'hi')).rejects.toThrow(NotFoundError);
            expect(commentsRepository.addComment).not.toHaveBeenCalled();
        });

        it('allows commenting on your own private itinerary', async () => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false, userId: 'owner-1' }));

            await expect(service.addComment('owner-1', 'itin-1', 'note to self')).resolves.toEqual({ id: 'comment-1' });
        });

        // Regression: addComment used to return the raw repository row (missing
        // postedAgo, present via .toDTO()), unlike getCommentsPageByItinerary which always
        // maps through .toDTO(). Callers that render the POST response directly
        // (optimistic inserts on web and mobile) never showed a timestamp until refetch.
        it('returns the comment through toDTO(), same as getCommentsPageByItinerary', async () => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: true }));
            const toDTO = vi.fn(() => ({ id: 'comment-1', postedAgo: 'just now' }));
            commentsRepository.addComment.mockResolvedValue({ id: 'comment-1', toDTO });

            const result = await service.addComment('commenter-1', 'itin-1', 'Nice trip!');

            expect(toDTO).toHaveBeenCalled();
            expect(result).toEqual({ id: 'comment-1', postedAgo: 'just now' });
        });
    });

    describe('replies', () => {
        const reply = async (userId, content) => {
            await service.addComment(userId, 'itin-1', content);
            await new Promise(resolve => setImmediate(resolve));
        };
        const replyNotices = () => notificationsService.createNotification.mock.calls.map(([notice]) => notice).filter(({ type }) => type === 'comment_reply');

        beforeEach(() => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary());
        });

        // Regression: whoever was answered on someone else's trip never got to know.
        it('tells who is answered, besides the owner of the trip', async () => {
            commentsRepository.findCommenterId.mockResolvedValue('replied-1');

            await reply('commenter-1', '@mimi where did you sleep?');

            expect(commentsRepository.findCommenterId).toHaveBeenCalledWith({ itineraryId: 'itin-1', username: 'mimi', authorId: 'commenter-1', ownerId: 'owner-1' });
            expect(replyNotices()).toEqual([{ userId: 'replied-1', actorId: 'commenter-1', type: 'comment_reply', itineraryId: 'itin-1', commentId: 'comment-1' }]);
            expect(notificationsService.createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'owner-1', type: 'comment' }));
        });

        it('tells the owner once when they are the one answered', async () => {
            commentsRepository.findCommenterId.mockResolvedValue('owner-1');

            await reply('commenter-1', '@owner great trip');

            expect(notificationsService.createNotification).toHaveBeenCalledTimes(1);
            expect(replyNotices()).toEqual([]);
        });

        it('tells nobody when that name has not commented on the trip', async () => {
            await reply('commenter-1', '@stranger look at this');

            expect(replyNotices()).toEqual([]);
        });

        it('takes a name further on in the comment as text, not as a reply', async () => {
            await reply('commenter-1', 'I went with @mimi last year');

            expect(commentsRepository.findCommenterId).not.toHaveBeenCalled();
        });

        it('tells nobody of a reply on a trip that is private by now', async () => {
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false }));

            await reply('owner-1', '@mimi thanks');

            expect(commentsRepository.findCommenterId).not.toHaveBeenCalled();
        });

        it('still posts the comment when looking up who is answered fails', async () => {
            commentsRepository.findCommenterId.mockRejectedValue(new Error('db down'));

            await expect(service.addComment('commenter-1', 'itin-1', '@mimi hi')).resolves.toEqual({ id: 'comment-1' });
        });
    });

    describe('deleteComment()', () => {
        const commentBy = (authorId) => ({ id: 'comment-1', itineraryId: 'itin-1', user: { id: authorId } });

        it('lets the author delete their own comment', async () => {
            commentsRepository.getCommentById.mockResolvedValue(commentBy('author-1'));

            await service.deleteComment('comment-1', 'author-1');

            expect(commentsRepository.deleteComment).toHaveBeenCalledWith('comment-1');
        });

        it('lets the owner of the trip delete a comment someone else left on it', async () => {
            commentsRepository.getCommentById.mockResolvedValue(commentBy('author-1'));
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ userId: 'owner-1' }));

            await service.deleteComment('comment-1', 'owner-1');

            expect(commentsRepository.deleteComment).toHaveBeenCalledWith('comment-1');
        });

        it('does not let a third person delete the comment', async () => {
            commentsRepository.getCommentById.mockResolvedValue(commentBy('author-1'));
            itineraryRepository.findById.mockResolvedValue(makeItinerary({ userId: 'owner-1' }));

            await expect(service.deleteComment('comment-1', 'stranger-1')).rejects.toBeInstanceOf(AuthError);
            expect(commentsRepository.deleteComment).not.toHaveBeenCalled();
        });

        it('throws NotFoundError when the comment does not exist', async () => {
            commentsRepository.getCommentById.mockResolvedValue(null);

            await expect(service.deleteComment('missing', 'author-1')).rejects.toBeInstanceOf(NotFoundError);
        });
    });
});
