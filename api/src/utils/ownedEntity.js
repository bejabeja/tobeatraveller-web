import { ConflictError } from '../errors/ConflictError.js';
import { NotFoundError } from '../errors/NotFoundError.js';

// Shared "fetch by id, 404 if missing or not owned" guard used by every
// service backing a simple per-user resource (van log, life diary, packing
// checklist, supplies) instead of each one hand-rolling the same three lines.
// Someone else's row answers 404, not 401 or 403: a 401 makes the client think
// the session ended, and a different answer would reveal which ids exist.
export async function getOwnedEntity(repository, id, userId, notFoundMessage) {
    const entity = await repository.findById(id);
    if (!entity || entity.userId !== userId) {
        throw new NotFoundError(notFoundMessage);
    }
    return entity;
}

// Offline mobile clients send the id of what they create, so a create replayed
// after its response was lost finds the row it already made instead of
// inserting a duplicate. Returns null when there is nothing to reuse.
export async function findClientCreatedEntity(repository, id, userId) {
    if (!id) return null;
    const entity = await repository.findById(id);
    if (entity && entity.userId !== userId) {
        throw new ConflictError("This id is already in use");
    }
    return entity;
}

// What an update or delete returns when the row was removed by another request between the
// ownership check and the write: a 404, not a TypeError on null.
export function assertStillExists(entity, notFoundMessage) {
    if (!entity) {
        throw new NotFoundError(notFoundMessage);
    }
    return entity;
}
