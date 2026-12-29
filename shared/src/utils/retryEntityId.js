// The id a new entry is sent with. Trying again after an answer that never came has to send the
// same one, so the API recognises an entry it already saved instead of making a second. If
// something was written or a photo added meanwhile the id is new: the API would answer with the
// first version and the change would be lost without a word.
export const createRetryEntityId = (newEntityId) => {
    let lastSent = null;
    return (payload, photos = []) => {
        const text = JSON.stringify(payload);
        const isRetry = lastSent?.text === text && photos.every((photo) => lastSent.photos.includes(photo));
        lastSent = { id: isRetry ? lastSent.id : newEntityId(), text, photos };
        return lastSent.id;
    };
};
