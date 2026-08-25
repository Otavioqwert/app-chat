// core/app.js - aplicação principal (tudo em minúsculo)

import { store } from './store.js';
import { plugin } from './plugin.js';

class app {
    constructor() {
        this.plugins = {};
        this.state = store.load('app_state') || {};
        this.events = {};
        this.ready = false;
    }

    // ===== registro de plugin =====
    register(plugin) {
        if (this.plugins[plugin.name]) {
            console.warn(`plugin "${plugin.name}" já registrado, sobrescrevendo.`);
        }
        this.plugins[plugin.name] = plugin;
        plugin.app = this;
        if (plugin.init) plugin.init();
        return this;
    }

    // ===== obter plugin =====
    get(name) {
        return this.plugins[name] || null;
    }

    // ===== estado =====
    setState(key, value) {
        this.state[key] = value;
        store.save('app_state', this.state);
        this.emit('state:change', { key, value });
    }

    getState(key) {
        return this.state[key];
    }

    // ===== eventos =====
    on(event, callback) {
        if (!this.events[event]) this.events[event] = [];
        this.events[event].push(callback);
        return this;
    }

    off(event, callback) {
        if (!this.events[event]) return;
        this.events[event] = this.events[event].filter(cb => cb !== callback);
        return this;
    }

    emit(event, data) {
        if (!this.events[event]) return;
        for (const cb of this.events[event]) {
            try { cb(data); } catch (e) { console.error(`erro no evento ${event}:`, e); }
        }
    }

    // ===== inicialização =====
    async start() {
        for (const name in this.plugins) {
            const p = this.plugins[name];
            if (p.start) {
                try { await p.start(); }
                catch (e) { console.error(`erro ao iniciar plugin ${name}:`, e); }
            }
        }
        this.ready = true;
        this.emit('app:ready');
        console.log('✅ app iniciado com plugins:', Object.keys(this.plugins));
        return this;
    }
}

// singleton
const appInstance = new app();
export default appInstance;
export { app };
