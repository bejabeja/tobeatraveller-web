import cors from 'cors';
import config from '../config/config.js';
import { ForbiddenError } from '../errors/ForbiddenError.js';

const getAcceptedOrigins = () => [config.appUrl, config.originTwo].filter(Boolean);

export const corsMiddleware = ({ acceptedOrigins } = {}) =>
    cors({
        origin: (origin, callback) => {
            const allowed = acceptedOrigins ?? getAcceptedOrigins();
            if (!origin) return callback(null, true);
            if (allowed.includes(origin)) return callback(null, true);
            if (config.nodeEnv === 'development' && origin?.includes('localhost')) return callback(null, true);
            // Refused, not failed: another site's request is the caller's doing, not a server error.
            return callback(new ForbiddenError('CORS policy error'));
        },
        credentials: true,
    });