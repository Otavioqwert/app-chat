// core/plugin.js - Classe base para plugins
export class Plugin {
    constructor(config) {
        this.name = config.name || 'plugin';
        this.deps = config.deps || [];
        this._init = config.init || null;
        this._start = config.start || null;
        this._stop = config.stop || null;
        this._handlers = {};
        this._state = {};
        this._methods = config.methods || {};
        this.app = null;
        this.enabled = false;
        this._data = {};
    }

    setApp(app) {
        this.app = app;
        return this;
    }

    // ===== MÉTODO CALL =====
    call(method, ...args) {
        if (this._methods[method]) {
            return this._methods[method].apply(this, args);
        }
        if (this[method] && typeof this[method] === 'function') {
            return this[method].apply(this, args);
        }
        throw new Error(`Método "${method}" não encontrado no plugin "${this.name}"`);
    }

    // ===== CICLO DE VIDA =====
    async init() {
        if (this._init) {
            await this._init.call(this, this);
        }
        return this;
    }

    async start() {
        if (this.enabled) return;
        this.enabled = true;
        if (this._start) {
            await this._start.call(this, this);
        }
        this.app?.emit(`plugin:${this.name}:started`);
        return this;
    }

    async stop() {
        if (!this.enabled) return;
        this.enabled = false;
        if (this._stop) {
            await this._stop.call(this, this);
        }
        this.app?.emit(`plugin:${this.name}:stopped`);
        return this;
    }

    // ===== ESTADO =====
    setState(key, val) {
        this._state[key] = val;
        this.app?.emit(`plugin:${this.name}:state`, { key, val });
    }

    getState(key) {
        return this._state[key];
    }

    // ===== EVENTOS =====
    on(event, cb) {
        if (!this._handlers[event]) this._handlers[event] = [];
        this._handlers[event].push(cb);
        return this;
    }

    emit(event, data) {
        if (!this._handlers[event]) return;
        for (const cb of this._handlers[event]) {
            try { cb(data, this); } catch (e) {
                console.error(`Erro no evento ${event} do plugin ${this.name}:`, e);
            }
        }
        this.app?.emit(`plugin:${this.name}:${event}`, data);
    }

    // ===== LOGS =====
    log(msg) { console.log(`[${this.name}] ${msg}`); }
    warn(msg) { console.warn(`[${this.name}] ⚠️ ${msg}`); }
    error(msg) { console.error(`[${this.name}] ❌ ${msg}`); }
}
