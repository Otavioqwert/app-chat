// CM.js - Config Manager com SHA-256
const K = 'chat_app_config';

export default class CM {
    constructor(eb) {
        this.eb = eb;
        this.c = this.l();
        // Cache da chave em memória (não persistida)
        this._apiKeyCache = null;
    }

    l() {
        const s = localStorage.getItem(K);
        if (s) try {
            const parsed = JSON.parse(s);
            // Se a chave ainda estiver em texto puro, converte para hash
            if (parsed.key && !this._isHash(parsed.key)) {
                parsed.key = this._hashKey(parsed.key);
                this.save(parsed);
            }
            return parsed;
        } catch(_) {}
        return {
            tokens: 8192,
            key: '',
            temperatura: 0.7,
            topP: 1,
            minK: 1,
            maxK: 50,
            minP: 0,
            maxP: 1,
            maxHistory: 20,
            timeout: 300,
        };
    }

    // Verifica se é um hash SHA-256 (64 caracteres hex)
    _isHash(str) {
        return /^[a-f0-9]{64}$/.test(str);
    }

    // Gera hash SHA-256 da chave
    async _hashKey(key) {
        if (!key) return '';
        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(key);
            const hashBuffer = await crypto.subtle.digest('SHA-256', data);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        } catch (e) {
            console.warn('Falha ao gerar hash, usando fallback:', e);
            // Fallback simples para compatibilidade
            return this._simpleHash(key);
        }
    }

    // Fallback para navegadores sem crypto.subtle
    _simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return 'fallback_' + Math.abs(hash).toString(16).padStart(8, '0');
    }

    // GET: retorna a chave original (se disponível em cache)
    getKey() {
        return this._apiKeyCache || '';
    }

    // SET: armazena hash, mantém cache em memória
    async setKey(rawKey) {
        if (!rawKey) {
            this._apiKeyCache = null;
            this.c.key = '';
            this.save();
            this.eb.emit('config:changed', { k: 'key', v: '' });
            return;
        }

        // Guarda em cache para uso durante a sessão
        this._apiKeyCache = rawKey;
        // Armazena hash no localStorage
        this.c.key = await this._hashKey(rawKey);
        this.save();
        this.eb.emit('config:changed', { k: 'key', v: '***' });
    }

    // Verifica se a chave armazenada corresponde à fornecida
    async verifyKey(rawKey) {
        if (!rawKey) return false;
        const hash = await this._hashKey(rawKey);
        return hash === this.c.key;
    }

    g(k) {
        if (k === 'key') return this.getKey();
        return this.c[k];
    }

    s(k, v) {
        if (k === 'key') {
            this.setKey(v);
            return;
        }
        this.c[k] = v;
        this.save();
        this.eb.emit('config:changed', { k, v });
    }

    u(n) {
        const merged = { ...this.c, ...n };
        // Se houver chave no update, trata separadamente
        if (n.key !== undefined) {
            // Se for string vazia ou hash, mantém
            if (n.key === '' || this._isHash(n.key)) {
                merged.key = n.key;
            } else {
                // Se for chave em texto puro, faz hash
                this._hashKey(n.key).then(hash => {
                    merged.key = hash;
                    this._apiKeyCache = n.key;
                    this.c = merged;
                    this.save();
                    this.eb.emit('config:updated', this.c);
                });
                return;
            }
        }

        if (merged.tokens && isNaN(merged.tokens)) merged.tokens = 8192;
        if (merged.tokens < 1) merged.tokens = 1;
        this.c = merged;
        this.save();
        this.eb.emit('config:updated', this.c);
    }

    save(data = null) {
        const toSave = data || this.c;
        localStorage.setItem(K, JSON.stringify(toSave));
    }

    effective(p) {
        const b = { ...this.c };
        // Não expõe a chave hash
        b.key = this._apiKeyCache || '';
        if (!p || p.type !== 'prompt') return b;
        const o = {};
        if (p.config?.temperature !== undefined) o.temperatura = p.config.temperature;
        if (p.config?.max_tokens !== undefined) o.tokens = p.config.max_tokens;
        if (p.config?.top_p !== undefined) o.topP = p.config.top_p;
        if (p.systemPrompt) o.systemPrompt = p.systemPrompt;
        return { ...b, ...o, overrides: o, profile: p };
    }
}
