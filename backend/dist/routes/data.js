"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = require("../services/database");
const logger_1 = __importDefault(require("../config/logger"));
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
const databaseService = new database_1.DatabaseService();
// Validation schemas
const querySchema = joi_1.default.object({
    tableName: joi_1.default.string().required(),
    filters: joi_1.default.array().items(joi_1.default.object({
        column: joi_1.default.string().required(),
        operator: joi_1.default.string().valid('eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'in').required(),
        value: joi_1.default.any().required()
    })).default([]),
    sorts: joi_1.default.array().items(joi_1.default.object({
        column: joi_1.default.string().required(),
        direction: joi_1.default.string().valid('asc', 'desc').required()
    })).default([]),
    page: joi_1.default.number().integer().min(1).default(1),
    pageSize: joi_1.default.number().integer().min(1).max(1000).default(50),
    searchQuery: joi_1.default.string().optional()
});
// GET /api/data/tables - Get all available tables
router.get('/tables', async (req, res) => {
    try {
        const tables = await databaseService.getTables();
        const response = {
            success: true,
            data: tables,
            message: 'Tables retrieved successfully'
        };
        res.json(response);
    }
    catch (error) {
        logger_1.default.error('Error fetching tables:', error);
        const response = {
            success: false,
            error: 'Failed to fetch tables'
        };
        res.status(500).json(response);
    }
});
// GET /api/data/tables/:tableName/columns - Get columns for a specific table
router.get('/tables/:tableName/columns', async (req, res) => {
    try {
        const { tableName } = req.params;
        const columns = await databaseService.getTableColumns(tableName);
        const response = {
            success: true,
            data: columns,
            message: 'Columns retrieved successfully'
        };
        res.json(response);
    }
    catch (error) {
        logger_1.default.error(`Error fetching columns for table ${req.params.tableName}:`, error);
        const response = {
            success: false,
            error: 'Failed to fetch table columns'
        };
        res.status(500).json(response);
    }
});
// GET /api/data/tables/:tableName/sample - Get sample data for a table
router.get('/tables/:tableName/sample', async (req, res) => {
    try {
        const { tableName } = req.params;
        const sampleSize = parseInt(req.query.size) || 5;
        const sampleData = await databaseService.getTableSample(tableName, sampleSize);
        const response = {
            success: true,
            data: sampleData,
            message: 'Sample data retrieved successfully'
        };
        res.json(response);
    }
    catch (error) {
        logger_1.default.error(`Error fetching sample data for table ${req.params.tableName}:`, error);
        const response = {
            success: false,
            error: 'Failed to fetch sample data'
        };
        res.status(500).json(response);
    }
});
// POST /api/data/query - Execute a data query
router.post('/query', async (req, res) => {
    try {
        const { error, value } = querySchema.validate(req.body);
        if (error) {
            const response = {
                success: false,
                error: error.details[0].message
            };
            return res.status(400).json(response);
        }
        const { tableName, filters, sorts, page, pageSize, searchQuery } = value;
        const result = await databaseService.executeQuery(tableName, filters, sorts, page, pageSize, searchQuery);
        const response = {
            success: true,
            data: result,
            message: 'Query executed successfully'
        };
        res.json(response);
    }
    catch (error) {
        logger_1.default.error('Error executing query:', error);
        const response = {
            success: false,
            error: 'Failed to execute query'
        };
        res.status(500).json(response);
    }
});
// POST /api/data/raw-sql - Execute raw SQL query (admin only)
router.post('/raw-sql', async (req, res) => {
    try {
        const { sqlQuery } = req.body;
        if (!sqlQuery) {
            const response = {
                success: false,
                error: 'SQL query is required'
            };
            return res.status(400).json(response);
        }
        // Basic SQL injection protection (in production, use more sophisticated methods)
        const dangerousPatterns = ['DROP', 'DELETE', 'UPDATE', 'INSERT', 'ALTER', 'TRUNCATE'];
        const queryUpper = sqlQuery.toUpperCase();
        if (dangerousPatterns.some(pattern => queryUpper.includes(pattern))) {
            const response = {
                success: false,
                error: 'Only SELECT queries are allowed'
            };
            return res.status(403).json(response);
        }
        const result = await databaseService.executeRawSQL(sqlQuery);
        const response = {
            success: true,
            data: result,
            message: 'Raw SQL query executed successfully'
        };
        res.json(response);
    }
    catch (error) {
        logger_1.default.error('Error executing raw SQL:', error);
        const response = {
            success: false,
            error: 'Failed to execute raw SQL query'
        };
        res.status(500).json(response);
    }
});
exports.default = router;
//# sourceMappingURL=data.js.map