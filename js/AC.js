// AC.js - API Client (modificado para usar a chave em memória)
export default class AC {
    constructor(cm, eb) {
        this.cm = cm;
        this.eb = eb;
    }

    _sanitizeMessages(messages) {
        return messages
        .filter(m => m && m.role && m.content && m.content.trim() !== '')
        .map(m => ({
            role: m.role,
            content: m.content.trim()
        }));
    }

    async send(model, messages, overrides = {}) {
        const cfg = this.cm.effective();
        const cleanMessages = this._sanitizeMessages(messages);
        if (cleanMessages.length === 0) {
            throw new Error('Nenhuma mensagem válida para enviar.');
        }

        // Obtém a chave original do cache em memória
        const apiKey = this.cm.getKey() || cfg.key;

        if (!apiKey) {
            throw new Error('Chave API não configurada. Configure no modal de configurações.');
        }

        const payload = {
            model,
            messages: cleanMessages,
            temperature: overrides.temperature ?? cfg.temperatura,
            max_tokens: overrides.max_tokens ?? cfg.tokens,
            top_p: overrides.top_p ?? cfg.topP,
            apiKey: apiKey, // Envia a chave original para o backend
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

        const result = this._extract(text);
        if (result.type === 'error') {
            throw new Error(result.data);
        }
        return result.data;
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
