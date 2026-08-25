// core/store.js - Persistência
const PREFIX = 'chat_app_';

export const store = {
    save(key, data) {
        try {
            localStorage.setItem(PREFIX + key, JSON.stringify(data));
        } catch (e) {
            console.warn(`[Store] Erro ao salvar ${key}:`, e);
        }
    },

    load(key, fallback = null) {
        try {
            const raw = localStorage.getItem(PREFIX + key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            console.warn(`[Store] Erro ao carregar ${key}:`, e);
            return fallback;
        }
    },

    remove(key) {
        localStorage.removeItem(PREFIX + key);
    },

    clear() {
        const keys = Object.keys(localStorage);
        for (const k of keys) {
            if (k.startsWith(PREFIX)) localStorage.removeItem(k);
        }
    }
};
