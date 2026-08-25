// js/SC.js - Secure Client (adaptado para plugins)

const SECURE_URL = '/api/secure';

export default class SC {
    constructor(app) {
        this.app = app;
        this.sessionKey = this._generateSessionKey();
    }

    _generateSessionKey() {
        const arr = new Uint8Array(32);
        crypto.getRandomValues(arr);
        return Array.from(arr, byte => byte.toString(16).padStart(2, '0')).join('');
    }

    // Criptografia simples (XOR + Base64)
    _encrypt(text) {
        if (!text) return '';
        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(text);
            const keyBytes = new TextEncoder().encode(this.sessionKey);
            const result = new Uint8Array(data.length);
            for (let i = 0; i < data.length; i++) {
                result[i] = data[i] ^ keyBytes[i % keyBytes.length];
            }
            return btoa(String.fromCharCode(...result))
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/, '');
        } catch (e) {
            console.error('[SC] Erro ao criptografar:', e);
            return '';
        }
    }

    _decrypt(encoded) {
        if (!encoded) return '';
        try {
            let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
            while (base64.length % 4) base64 += '=';
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            const keyBytes = new TextEncoder().encode(this.sessionKey);
            const result = new Uint8Array(bytes.length);
            for (let i = 0; i < bytes.length; i++) {
                result[i] = bytes[i] ^ keyBytes[i % keyBytes.length];
            }
            return new TextDecoder().decode(result);
        } catch (e) {
            console.error('[SC] Erro ao descriptografar:', e);
            return '';
        }
    }

    // Envia requisição segura
    async send(model, messages, overrides = {}) {
        // Obtém a chave do plugin config-api
        const configApi = this.app.get('config-api');
        const apiKey = configApi ? configApi.getKey() : '';
        if (!apiKey) {
            throw new Error('Chave API não configurada.');
        }

        const encryptedKey = this._encrypt(apiKey);
        if (!encryptedKey) {
            throw new Error('Erro ao criptografar a chave API.');
        }

        // Obtém configurações adicionais
        const configSkills = this.app.get('config-skills');
        const mainConfig = configSkills ? configSkills.get('main') : {};
        const payload = {
            model,
            messages: this._sanitizeMessages(messages),
            temperature: overrides.temperature ?? mainConfig.temperature ?? 0.7,
            max_tokens: overrides.max_tokens ?? mainConfig.maxTokens ?? 8192,
            top_p: overrides.top_p ?? 1.0,
            encryptedKey: encryptedKey,
            sessionKey: this.sessionKey,
        };

        const res = await fetch(SECURE_URL, {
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

        const result = this._extract(text);
        if (result.type === 'error') {
            throw new Error(result.data);
        }
        return result.data;
    }

    _sanitizeMessages(messages) {
        return messages
        .filter(m => m && m.role && m.content && m.content.trim() !== '')
        .map(m => ({
            role: m.role,
            content: m.content.trim()
        }));
    }

    _extract(raw) {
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
}
