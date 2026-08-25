// js/core/utils.js - Utilitários gerais

export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export function generateId(prefix = '') {
    return prefix + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
}

export function truncate(text, max = 100, suffix = '...') {
    if (!text || text.length <= max) return text;
    return text.substring(0, max) + suffix;
}

export function sanitizeMessages(messages) {
    return messages.filter(m => m && m.role && m.content?.trim())
    .map(m => ({ role: m.role, content: m.content.trim() }));
}

export function extractCode(response) {
    if (!response) return null;
    if (typeof response === 'string') {
        const match = response.match(/```(\w+)?\n([\s\S]*?)```/);
        return match ? match[2].trim() : response;
    }
    if (typeof response === 'object') {
        if (response.code) return response.code;
        if (response.raw) return response.raw;
        if (response.files?.length) {
            return response.files.map(f => f.code || f.content || '').join('\n\n');
        }
        return JSON.stringify(response, null, 2);
    }
    return String(response);
}

export function retry(fn, attempts = 3, delay = 1000) {
    return new Promise((resolve, reject) => {
        const tryFn = async (n) => {
            try {
                resolve(await fn());
            } catch (e) {
                if (n >= attempts) reject(e);
                else setTimeout(() => tryFn(n + 1), delay * (n + 1));
            }
        };
        tryFn(1);
    });
}

export default {
    sleep,
    generateId,
    truncate,
    sanitizeMessages,
    extractCode,
    retry
};
