import * as Sentry from "@sentry/node";
import multer from "multer";
import { BaseError } from "../errors/BaseError.js";
import { logger } from "../utils/logger.js";

const PAYLOAD_TOO_LARGE = 413;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const CONFLICT = 409;

// Postgres rejecting a value the request carried (an id that is not a UUID, a date that
// does not exist, a number too big for its column) or a row that raced another one. The
// request was wrong, not the server, so it must not answer 500 nor reach Sentry.
// 23514 is a CHECK constraint (an amount or a currency the database refuses).
const POSTGRES_BAD_VALUE_CODES = new Set(["22P02", "22007", "22008", "22003", "22001", "23514"]);
const POSTGRES_FOREIGN_KEY_VIOLATION = "23503";
const POSTGRES_UNIQUE_VIOLATION = "23505";

// Cloudinary refusing what the file really is (a text file sent as image/png): the upload was
// what was wrong, not the server. It marks its own refusals with an http_code of 400.
const CLOUDINARY_REFUSED_FILE = 400;

const databaseRequestError = (err) => {
    if (POSTGRES_BAD_VALUE_CODES.has(err.code)) return { status: BAD_REQUEST, message: "Invalid value in the request" };
    if (err.code === POSTGRES_FOREIGN_KEY_VIOLATION) return { status: NOT_FOUND, message: "Referenced item not found" };
    if (err.code === POSTGRES_UNIQUE_VIOLATION) return { status: CONFLICT, message: "Already exists" };
    return null;
};

// What goes wrong reading the request (its JSON, its file) before any code of ours runs: the
// request is what was wrong, not the server. Sizes a person can run into get the keys the apps
// show in their language; the rest only another program can trip, and it says what it is.
const requestError = (err) => {
    if (err instanceof multer.MulterError) {
        return err.code === "LIMIT_FILE_SIZE"
            ? { status: PAYLOAD_TOO_LARGE, message: "validation.imageTooLarge" }
            : { status: BAD_REQUEST, message: err.message };
    }
    if (err.type === "entity.too.large") return { status: PAYLOAD_TOO_LARGE, message: "validation.tooLong" };
    if (err.type === "entity.parse.failed") return { status: BAD_REQUEST, message: "Invalid JSON body" };
    // express.json() marks with `expose` the errors whose message is safe to send.
    if (err.expose && err.status >= BAD_REQUEST && err.status < 500) return { status: err.status, message: err.message };
    if (err.http_code === CLOUDINARY_REFUSED_FILE) return { status: BAD_REQUEST, message: "validation.imageInvalid" };
    return null;
};

export const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    const fromRequest = requestError(err);
    if (fromRequest) {
        Sentry.captureException(err);
        return res.status(fromRequest.status).json({ error: fromRequest.message });
    }
    const fromDatabase = databaseRequestError(err);
    if (fromDatabase) {
        logger.warn(`[db] answered ${fromDatabase.status} for ${err.code} (${err.constraint ?? "no constraint"})`);
        return res.status(fromDatabase.status).json({ error: fromDatabase.message });
    }
    const status = err instanceof BaseError ? err.statusCode : 500;
    if (status >= 500) logger.error('[ERROR]', err);
    Sentry.captureException(err);
    // An unexpected error's own message is about the inside (a database error, a stack
    // detail), not for whoever made the request: it is logged and reported above, and the
    // apps show their own message, in the person's language, when the answer brings none.
    if (!(err instanceof BaseError)) {
        return res.status(status).json({});
    }
    res.status(status).json({
        error: err.message,
        ...(err.field && { field: err.field }),
    });
}
