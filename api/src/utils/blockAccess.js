import { NotFoundError } from '../errors/NotFoundError.js';

// Whoever blocked, or is blocked by, the owner gets the same answer as if what the owner
// published did not exist (404, never 403, so a block is not revealed). The owner and an
// anonymous visitor are never affected.
export async function assertNotBlockedWith(blocksRepository, viewerId, ownerId, notFoundMessage) {
    if (!viewerId || viewerId === ownerId) return;
    if (await blocksRepository?.isBlockedEitherWay(viewerId, ownerId)) {
        throw new NotFoundError(notFoundMessage);
    }
}
