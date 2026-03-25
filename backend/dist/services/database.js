"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DatabaseService = void 0;
const supabase_1 = require("../config/supabase");
const logger_1 = __importDefault(require("../config/logger"));
class DatabaseService {
    async getTables() {
        try {
            const { data, error } = await supabase_1.supabase
                .from('information_schema.tables')
                .select('table_name, table_schema')
                .eq('table_schema', 'public')
                .eq('table_type', 'BASE TABLE');
            if (error)
                throw error;
            const tables = [];
            for (const table of data) {
                const columns = await this.getTableColumns(table.table_name);
                tables.push({
                    name: table.table_name,
                    schema: table.table_schema,
                    columns,
                    primaryKey: columns.filter(col => col.isPrimaryKey).map(col => col.name)
                });
            }
            return tables;
        }
        catch (error) {
            logger_1.default.error('Error fetching tables:', error);
            throw new Error('Failed to fetch tables');
        }
    }
    async getTableColumns(tableName) {
        try {
            const { data, error } = await supabase_1.supabase
                .from('information_schema.columns')
                .select('column_name, data_type, is_nullable')
                .eq('table_name', tableName)
                .eq('table_schema', 'public')
                .order('ordinal_position');
            if (error)
                throw error;
            return data.map(col => ({
                name: col.column_name,
                type: col.data_type,
                nullable: col.is_nullable === 'YES',
                isPrimaryKey: false // We'll need to determine this separately
            }));
        }
        catch (error) {
            logger_1.default.error(`Error fetching columns for table ${tableName}:`, error);
            throw new Error(`Failed to fetch columns for table ${tableName}`);
        }
    }
    async executeQuery(tableName, filters = [], sorts = [], page = 1, pageSize = 50, searchQuery) {
        try {
            const startTime = Date.now();
            let query = supabase_1.supabase.from(tableName).select('*', { count: 'exact' });
            // Apply filters
            filters.forEach(filter => {
                switch (filter.operator) {
                    case 'eq':
                        query = query.eq(filter.column, filter.value);
                        break;
                    case 'neq':
                        query = query.neq(filter.column, filter.value);
                        break;
                    case 'gt':
                        query = query.gt(filter.column, filter.value);
                        break;
                    case 'gte':
                        query = query.gte(filter.column, filter.value);
                        break;
                    case 'lt':
                        query = query.lt(filter.column, filter.value);
                        break;
                    case 'lte':
                        query = query.lte(filter.column, filter.value);
                        break;
                    case 'like':
                        query = query.ilike(filter.column, `%${filter.value}%`);
                        break;
                    case 'in':
                        query = query.in(filter.column, filter.value);
                        break;
                }
            });
            // Apply search across all text columns
            if (searchQuery) {
                const columns = await this.getTableColumns(tableName);
                const textColumns = columns.filter(col => col.type.includes('text') || col.type.includes('varchar'));
                if (textColumns.length > 0) {
                    const orConditions = textColumns.map(col => `${col.name}.ilike.%${searchQuery}%`).join(',');
                    query = query.or(orConditions);
                }
            }
            // Apply sorting
            sorts.forEach(sort => {
                query = query.order(sort.column, { ascending: sort.direction === 'asc' });
            });
            // Apply pagination
            const start = (page - 1) * pageSize;
            query = query.range(start, start + pageSize - 1);
            const { data, error, count } = await query;
            if (error)
                throw error;
            const executionTime = Date.now() - startTime;
            return {
                data: data || [],
                count: count || 0,
                query: 'SELECT query not available', // We'd need to build this
                executionTime
            };
        }
        catch (error) {
            logger_1.default.error('Error executing query:', error);
            throw new Error('Failed to execute query');
        }
    }
    async executeRawSQL(sqlQuery) {
        try {
            const startTime = Date.now();
            // Note: Supabase doesn't directly support raw SQL execution in the client
            // This would need to be implemented using RPC functions or edge functions
            // For now, we'll return a placeholder
            const executionTime = Date.now() - startTime;
            logger_1.default.warn('Raw SQL execution not implemented yet:', sqlQuery);
            return {
                data: [],
                count: 0,
                query: sqlQuery,
                executionTime
            };
        }
        catch (error) {
            logger_1.default.error('Error executing raw SQL:', error);
            throw new Error('Failed to execute raw SQL');
        }
    }
    async getTableSample(tableName, sampleSize = 5) {
        try {
            const { data, error } = await supabase_1.supabase
                .from(tableName)
                .select('*')
                .limit(sampleSize);
            if (error)
                throw error;
            return data || [];
        }
        catch (error) {
            logger_1.default.error(`Error fetching sample data for table ${tableName}:`, error);
            throw new Error(`Failed to fetch sample data for table ${tableName}`);
        }
    }
}
exports.DatabaseService = DatabaseService;
//# sourceMappingURL=database.js.map