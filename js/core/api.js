// js/core/api.js - API Client unificado
import { getConfig } from './config.js';

const URL = '/api/chat';
const SECURE_URL = '/api/secure';

export async function sendToAPI(model, messages, overrides = {}) {
    const cfg = getConfig();
    const apiKey = cfg.key || '';
    if (!apiKey) throw new Error('Chave API não configurada');

    // Se tiver chave criptografada, usar rota segura? Por simplicidade, usamos /api/chat
    const payload = {
        model,
        messages: sanitizeMessages(messages),
        temperature: overrides.temperature ?? cfg.temperatura,
        max_tokens: overrides.max_tokens ?? cfg.tokens,
        top_p: overrides.top_p ?? cfg.topP,
        apiKey: apiKey,
        ...(cfg.minK && { min_k: cfg.minK }),
        ...(cfg.maxK && { top_k: cfg.maxK }),
        ...(cfg.minP && { min_p: cfg.minP }),
    };

    const res = await fetch(URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });

    const text = await res.text();
    if (!res.ok) {
        let err = `HTTP ${res.status}`;
        try { const j = JSON.parse(text); err = j.error || j.message || err; } catch (_) {}
        throw new Error(err);
    }

    const result = extractResponse(text);
    if (result.type === 'error') throw new Error(result.data);
    return result.data;
}

function sanitizeMessages(messages) {
    return messages
    .filter(m => m && m.role && m.content && m.content.trim() !== '')
    .map(m => ({ role: m.role, content: m.content.trim() }));
}

function extractResponse(raw) {
    try {
        const p = JSON.parse(raw);
        if (p.error) return { type: 'error', data: p.error.message || p.error };
        if (p.choices && p.choices[0]?.message?.content) {
            return { type: 'success', data: p.choices[0].message.content };
        }
        if (p.content) return { type: 'success', data: p.content };
        if (p.text) return { type: 'success', data: p.text };
        return { type: 'fallback', data: JSON.stringify(p) };
    } catch (_) {
        let c = raw.replace(/[^\x20-\x7E\u00C0-\u00FF\n\r\t.,!?;:'"()\-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
        if (c) return { type: 'fallback', data: c };
        return { type: 'error', data: 'Resposta vazia' };
    }
}

export default {
    sendToAPI
};
