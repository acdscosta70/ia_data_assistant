"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimiter = exports.requireAdmin = exports.authenticateApiKey = void 0;
// Simple API key authentication middleware
const authenticateApiKey = (req, res, next) => {
    const apiKey = req.header('X-API-Key') || req.query.apiKey;
    const validApiKey = process.env.API_KEY;
    // If no API key is configured, skip authentication
    if (!validApiKey) {
        return next();
    }
    if (!apiKey || apiKey !== validApiKey) {
        const response = {
            success: false,
            error: 'Invalid or missing API key'
        };
        return res.status(401).json(response);
    }
    // Set a mock user for now (in production, validate against database)
    req.user = {
        id: 'api-user',
        email: 'api@example.com',
        role: 'user'
    };
    next();
};
exports.authenticateApiKey = authenticateApiKey;
// Admin role middleware
const requireAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        const response = {
            success: false,
            error: 'Admin privileges required'
        };
        return res.status(403).json(response);
    }
    next();
};
exports.requireAdmin = requireAdmin;
// Rate limiting middleware would go here
const rateLimiter = (windowMs, max) => {
    const requests = new Map();
    return (req, res, next) => {
        const clientId = req.ip || 'unknown';
        const now = Date.now();
        const windowStart = now - windowMs;
        // Clean up old entries
        for (const [key, value] of requests.entries()) {
            if (value.resetTime < now) {
                requests.delete(key);
            }
        }
        const clientData = requests.get(clientId);
        if (!clientData) {
            requests.set(clientId, { count: 1, resetTime: now + windowMs });
            return next();
        }
        if (clientData.count >= max) {
            const response = {
                success: false,
                error: 'Too many requests. Please try again later.'
            };
            return res.status(429).json(response);
        }
        clientData.count++;
        next();
    };
};
exports.rateLimiter = rateLimiter;
//# sourceMappingURL=auth.js.map