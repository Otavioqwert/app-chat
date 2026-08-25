// core/Model.js
export class Model {
    constructor() {
        this.data = {
            config: { tokens: 8192, key: '', temperatura: 0.7, topP: 1, minK: 1, maxK: 50, minP: 0, maxP: 1, maxHistory: 20, timeout: 300 },
            sessions: [],
            activeSessionId: null,
            models: [],
            activeModel: null,
            profiles: [],
            activeProfileId: null,
            // estado do agente
            agentMode: false,
            agentContext: [],
        };
        this.listeners = {};
        this.load();
    }

    // Persistência
    load() {
        try {
            const saved = localStorage.getItem('app_model');
            if (saved) {
                const parsed = JSON.parse(saved);
                this.data = { ...this.data, ...parsed };
            }
        } catch (e) {}
    }

    save() {
        try {
            localStorage.setItem('app_model', JSON.stringify(this.data));
        } catch (e) {}
    }

    // Getters e Setters com notificação
    get(key) { return this.data[key]; }
    set(key, value) {
        this.data[key] = value;
        this.save();
        this.notify(key, value);
    }

    // Nested get/set (ex: config.tokens)
    getNested(path) {
        return path.split('.').reduce((obj, key) => obj?.[key], this.data);
    }
    setNested(path, value) {
        const parts = path.split('.');
        const last = parts.pop();
        let obj = this.data;
        for (const p of parts) {
            if (!obj[p]) obj[p] = {};
            obj = obj[p];
        }
        obj[last] = value;
        this.save();
        this.notify(path, value);
    }

    // Eventos
    on(event, callback) {
        if (!this.listeners[event]) this.listeners[event] = [];
        this.listeners[event].push(callback);
    }
    off(event, callback) {
        if (!this.listeners[event]) return;
        this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    }
    notify(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(cb => cb(data));
        }
        // Notificação geral
        if (this.listeners['*']) {
            this.listeners['*'].forEach(cb => cb(event, data));
        }
    }
}
