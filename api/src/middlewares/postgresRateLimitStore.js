import { createHash } from "node:crypto";
import { RateLimitRepository } from "../repositories/rateLimitRepository.js";
import { logger } from "../utils/logger.js";

const rateLimitRepository = new RateLimitRepository();

// An IP or an email is personal data: only a hash of it is stored.
const hashedKey = (prefix, key) => createHash("sha256").update(`${prefix}:${key}`).digest("hex");

// Counters shared by every instance of the API. `prefix` keeps each limiter's counters apart,
// since several of them key by the same IP or email.
// If the database fails the request is let through (counted as the first hit) instead of
// answering 500: the limiters protect, they are not what a request needs to succeed.
export class PostgresRateLimitStore {
    constructor(prefix, repository = rateLimitRepository) {
        this.prefix = prefix;
        this.repository = repository;
    }

    init(options) {
        this.windowMs = options.windowMs;
    }

    async increment(key) {
        try {
            return await this.repository.increment(hashedKey(this.prefix, key), this.windowMs);
        } catch (error) {
            logger.error(`[rate-limit] ${this.prefix}: counting failed, letting the request through:`, error.message);
            return { totalHits: 1, resetTime: new Date(Date.now() + this.windowMs) };
        }
    }

    async decrement(key) {
        try {
            await this.repository.decrement(hashedKey(this.prefix, key));
        } catch (error) {
            logger.error(`[rate-limit] ${this.prefix}: uncounting failed:`, error.message);
        }
    }

    async resetKey(key) {
        try {
            await this.repository.reset(hashedKey(this.prefix, key));
        } catch (error) {
            logger.error(`[rate-limit] ${this.prefix}: reset failed:`, error.message);
        }
    }
}

export const sharedStore = (name) => new PostgresRateLimitStore(name);
