"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.capitalizeFirstLetter = exports.truncateText = exports.isValidEmail = exports.parseQueryParams = exports.sanitizeColumnName = exports.debounce = exports.generateId = exports.formatNumber = exports.formatCurrency = exports.formatDate = void 0;
const formatDate = (date) => {
    const d = new Date(date);
    return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};
exports.formatDate = formatDate;
const formatCurrency = (value, currency = 'BRL') => {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency
    }).format(value);
};
exports.formatCurrency = formatCurrency;
const formatNumber = (value) => {
    return new Intl.NumberFormat('pt-BR').format(value);
};
exports.formatNumber = formatNumber;
const generateId = () => {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
};
exports.generateId = generateId;
const debounce = (func, wait) => {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(null, args), wait);
    };
};
exports.debounce = debounce;
const sanitizeColumnName = (name) => {
    return name.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
};
exports.sanitizeColumnName = sanitizeColumnName;
const parseQueryParams = (queryString) => {
    const params = {};
    const urlParams = new URLSearchParams(queryString);
    for (const [key, value] of urlParams.entries()) {
        params[key] = value;
    }
    return params;
};
exports.parseQueryParams = parseQueryParams;
const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};
exports.isValidEmail = isValidEmail;
const truncateText = (text, maxLength) => {
    if (text.length <= maxLength)
        return text;
    return text.substring(0, maxLength) + '...';
};
exports.truncateText = truncateText;
const capitalizeFirstLetter = (str) => {
    return str.charAt(0).toUpperCase() + str.slice(1);
};
exports.capitalizeFirstLetter = capitalizeFirstLetter;
//# sourceMappingURL=index.js.map