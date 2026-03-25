"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseConfig = exports.supabase = void 0;
const supabase_js_1 = require("@supabase/supabase-js");
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;
if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing Supabase configuration. Please check your environment variables.');
}
exports.supabase = (0, supabase_js_1.createClient)(supabaseUrl, supabaseServiceKey);
exports.databaseConfig = {
    url: supabaseUrl,
    key: supabaseServiceKey,
    schema: 'public'
};
//# sourceMappingURL=supabase.js.map