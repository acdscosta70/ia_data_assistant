"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const nlp_1 = require("../services/nlp");
const database_1 = require("../services/database");
const shared_1 = require("@ai-data-assistant/shared");
const logger_1 = __importDefault(require("../config/logger"));
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
const nlpService = new nlp_1.NLPService();
const databaseService = new database_1.DatabaseService();
// In-memory chat history (in production, use Redis or database)
const chatHistory = new Map();
// Validation schema
const chatSchema = joi_1.default.object({
    message: joi_1.default.string().required().min(1).max(500),
    sessionId: joi_1.default.string().optional(),
    context: joi_1.default.object({
        currentTable: joi_1.default.string().optional(),
        availableTables: joi_1.default.array().items(joi_1.default.string()).optional(),
        previousQueries: joi_1.default.array().items(joi_1.default.string()).optional()
    }).optional()
});
// POST /api/chat/message - Process natural language query
router.post('/message', async (req, res) => {
    try {
        const { error, value } = chatSchema.validate(req.body);
        if (error) {
            const response = {
                success: false,
                error: error.details[0].message
            };
            return res.status(400).json(response);
        }
        const { message, sessionId = 'default', context } = value;
        // Create user message
        const userMessage = {
            id: (0, shared_1.generateId)(),
            content: message,
            role: 'user',
            timestamp: new Date()
        };
        // Get or create chat history
        if (!chatHistory.has(sessionId)) {
            chatHistory.set(sessionId, []);
        }
        const history = chatHistory.get(sessionId);
        history.push(userMessage);
        try {
            // Get available tables for context
            const availableTables = await databaseService.getTables();
            // Create NL query request
            const nlRequest = {
                message,
                context: {
                    ...context,
                    availableTables: availableTables.map(t => t.name),
                    previousQueries: history
                        .filter(msg => msg.queryGenerated)
                        .slice(-3) // Last 3 queries for context
                        .map(msg => msg.queryGenerated)
                }
            };
            // Process natural language query
            const nlResponse = await nlpService.processNaturalLanguageQuery(nlRequest, availableTables);
            if (!nlResponse.sqlQuery || nlResponse.confidence < 0.3) {
                const assistantMessage = {
                    id: (0, shared_1.generateId)(),
                    content: `Desculpe, não consegui entender sua pergunta. Pode reformular ou ser mais específico sobre quais dados você gostaria de ver?

Algumas sugestões:
- "Mostre todos os registros da tabela [nome]"
- "Quantos registros existem na tabela [nome]?"
- "Filtre dados por [coluna] igual a [valor]"`,
                    role: 'assistant',
                    timestamp: new Date()
                };
                history.push(assistantMessage);
                const response = {
                    success: true,
                    data: {
                        message: assistantMessage,
                        queryResult: null,
                        confidence: nlResponse.confidence
                    }
                };
                return res.json(response);
            }
            // Execute the generated query
            let queryResult;
            let chatResponse;
            if (nlResponse.suggestedTable) {
                // Use structured query execution
                queryResult = await databaseService.executeQuery(nlResponse.suggestedTable, [], // We'd need to parse filters from the SQL
                [], // We'd need to parse sorts from the SQL
                1, 50);
                chatResponse = await nlpService.generateChatResponse(message, queryResult, nlResponse.sqlQuery);
            }
            else {
                // Use raw SQL execution (limited)
                queryResult = await databaseService.executeRawSQL(nlResponse.sqlQuery);
                chatResponse = `Executei sua consulta e encontrei ${queryResult.count} resultados. ${nlResponse.explanation}`;
            }
            // Create assistant message
            const assistantMessage = {
                id: (0, shared_1.generateId)(),
                content: chatResponse,
                role: 'assistant',
                timestamp: new Date(),
                queryGenerated: nlResponse.sqlQuery,
                resultsCount: queryResult.count
            };
            history.push(assistantMessage);
            // Keep only last 20 messages per session
            if (history.length > 20) {
                history.splice(0, history.length - 20);
            }
            const response = {
                success: true,
                data: {
                    message: assistantMessage,
                    queryResult,
                    confidence: nlResponse.confidence,
                    sqlQuery: nlResponse.sqlQuery
                }
            };
            res.json(response);
        }
        catch (queryError) {
            logger_1.default.error('Error processing query:', queryError);
            const assistantMessage = {
                id: (0, shared_1.generateId)(),
                content: 'Ocorreu um erro ao processar sua consulta. Por favor, tente reformular a pergunta ou verifique se os nomes das tabelas e colunas estão corretos.',
                role: 'assistant',
                timestamp: new Date()
            };
            history.push(assistantMessage);
            const response = {
                success: true,
                data: {
                    message: assistantMessage,
                    queryResult: null,
                    confidence: 0.0
                }
            };
            res.json(response);
        }
    }
    catch (error) {
        logger_1.default.error('Error in chat endpoint:', error);
        const response = {
            success: false,
            error: 'Failed to process chat message'
        };
        res.status(500).json(response);
    }
});
// GET /api/chat/history/:sessionId - Get chat history
router.get('/history/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const history = chatHistory.get(sessionId) || [];
        const response = {
            success: true,
            data: history,
            message: 'Chat history retrieved successfully'
        };
        res.json(response);
    }
    catch (error) {
        logger_1.default.error('Error retrieving chat history:', error);
        const response = {
            success: false,
            error: 'Failed to retrieve chat history'
        };
        res.status(500).json(response);
    }
});
// DELETE /api/chat/history/:sessionId - Clear chat history
router.delete('/history/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        chatHistory.delete(sessionId);
        const response = {
            success: true,
            message: 'Chat history cleared successfully'
        };
        res.json(response);
    }
    catch (error) {
        logger_1.default.error('Error clearing chat history:', error);
        const response = {
            success: false,
            error: 'Failed to clear chat history'
        };
        res.status(500).json(response);
    }
});
// GET /api/chat/suggestions - Get query suggestions
router.get('/suggestions', async (req, res) => {
    try {
        const tables = await databaseService.getTables();
        const suggestions = [
            'Mostre todos os dados',
            'Quantos registros existem?',
            'Mostre os últimos 10 registros',
            'Filtre por data de hoje',
            'Agrupe por categoria e conte',
            'Mostre estatísticas básicas',
        ];
        // Add table-specific suggestions if tables exist
        if (tables.length > 0) {
            const firstTable = tables[0];
            suggestions.push(`Mostre dados da tabela ${firstTable.name}`, `Quantos registros na tabela ${firstTable.name}?`);
        }
        const response = {
            success: true,
            data: suggestions,
            message: 'Query suggestions retrieved successfully'
        };
        res.json(response);
    }
    catch (error) {
        logger_1.default.error('Error getting suggestions:', error);
        const response = {
            success: false,
            error: 'Failed to get query suggestions'
        };
        res.status(500).json(response);
    }
});
exports.default = router;
//# sourceMappingURL=chat.js.map