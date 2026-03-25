"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const dotenv_1 = __importDefault(require("dotenv"));
const logger_1 = __importDefault(require("./config/logger"));
const auth_1 = require("./middleware/auth");
const data_1 = __importDefault(require("./routes/data"));
const chat_1 = __importDefault(require("./routes/chat"));
// Load environment variables
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3001;
// Middleware
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// Rate limiting
app.use((0, auth_1.rateLimiter)(15 * 60 * 1000, 100)); // 100 requests per 15 minutes
// Request logging
app.use((req, res, next) => {
    logger_1.default.info(`${req.method} ${req.path} - ${req.ip}`);
    next();
});
// Health check endpoint
app.get('/api/health', (req, res) => {
    const response = {
        success: true,
        data: {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            version: process.env.npm_package_version || '1.0.0'
        },
        message: 'Server is running'
    };
    res.json(response);
});
// API routes
app.use('/api/data', auth_1.authenticateApiKey, data_1.default);
app.use('/api/chat', auth_1.authenticateApiKey, chat_1.default);
// 404 handler
app.use((req, res) => {
    const response = {
        success: false,
        error: 'Endpoint not found'
    };
    res.status(404).json(response);
});
// Error handler
app.use((error, req, res, next) => {
    logger_1.default.error('Unhandled error:', error);
    const response = {
        success: false,
        error: process.env.NODE_ENV === 'production'
            ? 'Internal server error'
            : error.message
    };
    res.status(500).json(response);
});
// Start server
app.listen(PORT, () => {
    logger_1.default.info(`🚀 AI Data Assistant Backend running on port ${PORT}`);
    logger_1.default.info(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    logger_1.default.info(`🔗 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
    // Check required environment variables
    const requiredEnvVars = [
        'SUPABASE_URL',
        'SUPABASE_SERVICE_KEY'
    ];
    const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
    if (missingVars.length > 0) {
        logger_1.default.warn(`⚠️  Missing environment variables: ${missingVars.join(', ')}`);
        logger_1.default.warn('Some features may not work properly. Please check your .env file.');
    }
    // Check AI provider configuration
    if (!process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY) {
        logger_1.default.warn('⚠️  No AI provider API key found. Chat functionality will not work.');
        logger_1.default.warn('Please set either OPENAI_API_KEY or ANTHROPIC_API_KEY in your .env file.');
    }
});
// Graceful shutdown
process.on('SIGTERM', () => {
    logger_1.default.info('SIGTERM received, shutting down gracefully');
    process.exit(0);
});
process.on('SIGINT', () => {
    logger_1.default.info('SIGINT received, shutting down gracefully');
    process.exit(0);
});
exports.default = app;
//# sourceMappingURL=index.js.map