// "Reply" writes the username of who is answered at the start of the comment: "@mimi ...".
const REPLY_PREFIX = /^@(\S+)\s/;

export const repliedUsername = (content) => content.match(REPLY_PREFIX)?.[1] ?? null;
