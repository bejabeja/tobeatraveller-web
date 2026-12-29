import { waitUntil } from '@vercel/functions';

// Vercel may stop the function once the answer is sent, with an email or a push still on its way:
// this keeps it running until the promise ends. Anywhere else it does nothing. Gives the same
// promise back, whose failure is still for the caller to handle.
export const finishAfterResponse = (promise) => {
    waitUntil(promise.catch(() => {}));
    return promise;
};
