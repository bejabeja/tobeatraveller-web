import { AuthError } from "../errors/AuthError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { finishAfterResponse } from "../utils/afterResponse.js";
import { assertNotBlockedWith } from "../utils/blockAccess.js";
import { repliedUsername } from "../utils/commentReply.js";
import { assertItineraryVisible } from "../utils/itineraryAccess.js";

export class CommentsService {
    constructor(commentsRepository, userRepository, notificationsService = null, itineraryRepository = null, blocksRepository = null) {
        this.commentsRepository = commentsRepository;
        this.userRepository = userRepository;
        this.notificationsService = notificationsService;
        this.itineraryRepository = itineraryRepository;
        this.blocksRepository = blocksRepository;
    }

    async addComment(userId, itineraryId, content) {
        const itinerary = await this.itineraryRepository?.findById(itineraryId);
        assertItineraryVisible(itinerary, userId);
        if (await this.blocksRepository?.isBlockedEitherWay(userId, itinerary.userId)) {
            throw new ForbiddenError("validation.blockedCannotComment");
        }
        const result = await this.commentsRepository.addComment(userId, itineraryId, content);

        if (itinerary?.userId && itinerary.userId !== userId) {
            this.notificationsService?.createNotification({
                userId: itinerary.userId, actorId: userId, type: 'comment',
                itineraryId, commentId: result.id
            }).catch(() => {});
        }
        finishAfterResponse(this.notifyReply({ userId, itinerary, content, commentId: result.id })).catch(() => {});

        return result.toDTO();
    }

    // Only someone who already commented on the trip is told, so that writing a username is not
    // a way to reach anyone. The owner hears of every comment already, and nobody else can open
    // a trip that is private by now.
    async notifyReply({ userId, itinerary, content, commentId }) {
        const username = repliedUsername(content);
        if (!username || !itinerary?.isPublic) return;

        const repliedUserId = await this.commentsRepository.findCommenterId({
            itineraryId: itinerary.id, username, authorId: userId, ownerId: itinerary.userId,
        });
        if (!repliedUserId || repliedUserId === itinerary.userId) return;

        await this.notificationsService?.createNotification({
            userId: repliedUserId, actorId: userId, type: 'comment_reply', itineraryId: itinerary.id, commentId,
        });
    }

    async getCommentsPageByItinerary(itineraryId, requestingUserId, { limit, offset }) {
        const itinerary = await this.itineraryRepository?.findById(itineraryId);
        assertItineraryVisible(itinerary, requestingUserId);
        await assertNotBlockedWith(this.blocksRepository, requestingUserId, itinerary.userId, "Itinerary not found");
        const [comments, totalCount] = await Promise.all([
            this.commentsRepository.getCommentsByItinerary(itineraryId, { limit, offset, viewerId: requestingUserId }),
            this.commentsRepository.countByItinerary(itineraryId, requestingUserId),
        ]);
        return { comments: comments.map(comment => comment.toDTO()), totalCount };
    }

    async deleteComment(commentId, userId) {
        const comment = await this.commentsRepository.getCommentById(commentId);
        if (!comment) throw new NotFoundError("Comment not found");

        if (comment.user.id !== userId && !await this.isItineraryOwner(comment.itineraryId, userId)) {
            throw new AuthError();
        }

        await this.commentsRepository.deleteComment(commentId);
    }

    async isItineraryOwner(itineraryId, userId) {
        const itinerary = await this.itineraryRepository?.findById(itineraryId);
        return itinerary?.userId === userId;
    }
}
