// core/store.js - gerenciador de estado persistente

const prefix = 'chat_app_';

export const store = {
    // salva
    save(key, data) {
        try {
            localStorage.setItem(prefix + key, JSON.stringify(data));
        } catch (e) {
            console.warn('não foi possível salvar:', key, e);
        }
    },

    // carrega
    load(key, fallback = null) {
        try {
            const raw = localStorage.getItem(prefix + key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            console.warn('não foi possível carregar:', key, e);
            return fallback;
        }
    },

    // remove
    remove(key) {
        localStorage.removeItem(prefix + key);
    },

    // limpa tudo (cuidado)
    clear() {
        const keys = Object.keys(localStorage);
        for (const k of keys) {
            if (k.startsWith(prefix)) localStorage.removeItem(k);
        }
    }
};

export default store;
