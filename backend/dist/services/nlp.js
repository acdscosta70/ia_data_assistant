"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NLPService = void 0;
const openai_1 = __importDefault(require("openai"));
const sdk_1 = __importDefault(require("@anthropic-ai/sdk"));
const logger_1 = __importDefault(require("../config/logger"));
const openai = process.env.OPENAI_API_KEY ? new openai_1.default({
    apiKey: process.env.OPENAI_API_KEY
}) : null;
const anthropic = process.env.ANTHROPIC_API_KEY ? new sdk_1.default({
    apiKey: process.env.ANTHROPIC_API_KEY
}) : null;
class NLPService {
    constructor() {
        this.preferredProvider = 'openai';
        // Determine which provider to use based on available API keys
        if (process.env.OPENAI_API_KEY) {
            this.preferredProvider = 'openai';
        }
        else if (process.env.ANTHROPIC_API_KEY) {
            this.preferredProvider = 'anthropic';
        }
        else {
            throw new Error('No AI provider API key found. Please set OPENAI_API_KEY or ANTHROPIC_API_KEY');
        }
    }
    async processNaturalLanguageQuery(request, availableTables) {
        try {
            const systemPrompt = this.buildSystemPrompt(availableTables);
            const userPrompt = this.buildUserPrompt(request);
            let response;
            if (this.preferredProvider === 'openai' && openai) {
                response = await this.queryOpenAI(systemPrompt, userPrompt);
            }
            else if (this.preferredProvider === 'anthropic' && anthropic) {
                response = await this.queryAnthropic(systemPrompt, userPrompt);
            }
            else {
                throw new Error('No AI provider available');
            }
            return this.parseAIResponse(response);
        }
        catch (error) {
            logger_1.default.error('Error processing natural language query:', error);
            throw new Error('Failed to process natural language query');
        }
    }
    async queryOpenAI(systemPrompt, userPrompt) {
        if (!openai)
            throw new Error('OpenAI client not initialized');
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.1,
            max_tokens: 1000
        });
        return completion.choices[0]?.message?.content || '';
    }
    async queryAnthropic(systemPrompt, userPrompt) {
        if (!anthropic)
            throw new Error('Anthropic client not initialized');
        const message = await anthropic.messages.create({
            model: 'claude-sonnet-4-20250514',
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
            temperature: 0.1,
            max_tokens: 1000
        });
        const content = message.content[0];
        return content.type === 'text' ? content.text : '';
    }
    buildSystemPrompt(tables) {
        const tableSchemas = tables.map(table => {
            const columnsInfo = table.columns.map(col => `${col.name} (${col.type}${col.nullable ? ', nullable' : ', not null'}${col.isPrimaryKey ? ', primary key' : ''})`).join(', ');
            return `Table: ${table.name}\\nColumns: ${columnsInfo}`;
        }).join('\\n\\n');
        return `You are a SQL query generator for PostgreSQL. Your task is to convert natural language questions into SQL queries based on the provided database schema.

Database Schema:
${tableSchemas}

Rules:
1. Generate valid PostgreSQL SQL queries only
2. Always use proper table and column names from the schema
3. For date comparisons, use PostgreSQL date functions
4. Use ILIKE for case-insensitive text searches
5. Always include appropriate WHERE clauses for filtering
6. Use LIMIT for queries that might return too many results
7. Respond in JSON format with: {"sql": "query", "explanation": "what the query does", "confidence": 0.9, "suggestedTable": "main_table"}

Examples:
- "Show me all users" → SELECT * FROM users LIMIT 100
- "How many orders were placed today?" → SELECT COUNT(*) FROM orders WHERE created_at >= CURRENT_DATE
- "Find products with price over 100" → SELECT * FROM products WHERE price > 100`;
    }
    buildUserPrompt(request) {
        let prompt = `Natural Language Query: "${request.message}"`;
        if (request.context?.currentTable) {
            prompt += `\\nCurrent Table Context: ${request.context.currentTable}`;
        }
        if (request.context?.previousQueries?.length) {
            prompt += `\\nPrevious Queries: ${request.context.previousQueries.join(', ')}`;
        }
        prompt += '\\n\\nGenerate the SQL query and respond in the specified JSON format.';
        return prompt;
    }
    parseAIResponse(response) {
        try {
            // Try to extract JSON from the response
            const jsonMatch = response.match(/\\{[\\s\\S]*\\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return {
                    sqlQuery: parsed.sql || '',
                    explanation: parsed.explanation || 'Query generated successfully',
                    confidence: parsed.confidence || 0.8,
                    suggestedTable: parsed.suggestedTable
                };
            }
            // Fallback: try to extract SQL query from response
            const sqlMatch = response.match(/SELECT[\\s\\S]*?(?:;|$)/i);
            return {
                sqlQuery: sqlMatch ? sqlMatch[0].trim() : '',
                explanation: 'Query extracted from AI response',
                confidence: 0.6
            };
        }
        catch (error) {
            logger_1.default.error('Error parsing AI response:', error);
            return {
                sqlQuery: '',
                explanation: 'Failed to parse AI response',
                confidence: 0.0
            };
        }
    }
    async generateChatResponse(userMessage, queryResult, queryExecuted) {
        try {
            const prompt = `User asked: "${userMessage}"
Query executed: ${queryExecuted}
Results: ${JSON.stringify(queryResult, null, 2)}

Generate a conversational response that:
1. Answers the user's question based on the data
2. Highlights key insights or patterns
3. Suggests follow-up questions if appropriate
4. Keeps the tone friendly and professional
5. Limit response to 2-3 sentences

Response:`;
            let response;
            if (this.preferredProvider === 'openai' && openai) {
                const completion = await openai.chat.completions.create({
                    model: 'gpt-4o-mini',
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.7,
                    max_tokens: 300
                });
                response = completion.choices[0]?.message?.content || '';
            }
            else if (this.preferredProvider === 'anthropic' && anthropic) {
                const message = await anthropic.messages.create({
                    model: 'claude-sonnet-4-20250514',
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.7,
                    max_tokens: 300
                });
                const content = message.content[0];
                response = content.type === 'text' ? content.text : '';
            }
            else {
                response = `Found ${queryResult.count} results for your query.`;
            }
            return response.trim();
        }
        catch (error) {
            logger_1.default.error('Error generating chat response:', error);
            return `Found ${queryResult.count} results matching your query.`;
        }
    }
}
exports.NLPService = NLPService;
//# sourceMappingURL=nlp.js.map