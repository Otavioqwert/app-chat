// core/plugin.js - classe base para plugins

export class plugin {
    constructor(config) {
        this.name = config.name || 'plugin';
        this.desc = config.desc || '';
        this.version = config.version || '1.0';
        this.deps = config.deps || [];
        this.app = null;
        this.enabled = false;
        this._init = config.init || null;
        this._start = config.start || null;
        this._stop = config.stop || null;
        this._destroy = config.destroy || null;
        this._handlers = config.handlers || {};
        this._ui = config.ui || null;
        this._state = config.state || {};
    }

    // ===== ciclo de vida =====
    init() {
        if (this._init) this._init(this);
        return this;
    }

    async start() {
        if (this.enabled) return;
        this.enabled = true;
        if (this._start) await this._start(this);
        this.app?.emit(`plugin:${this.name}:started`);
        return this;
    }

    async stop() {
        if (!this.enabled) return;
        this.enabled = false;
        if (this._stop) await this._stop(this);
        this.app?.emit(`plugin:${this.name}:stopped`);
        return this;
    }

    destroy() {
        if (this._destroy) this._destroy(this);
        this.app?.emit(`plugin:${this.name}:destroyed`);
        return this;
    }

    // ===== estado interno =====
    setState(key, value) {
        this._state[key] = value;
        this.app?.emit(`plugin:${this.name}:state`, { key, value });
    }

    getState(key) {
        return this._state[key];
    }

    // ===== eventos =====
    on(event, callback) {
        if (!this._handlers[event]) this._handlers[event] = [];
        this._handlers[event].push(callback);
        return this;
    }

    emit(event, data) {
        if (!this._handlers[event]) return;
        for (const cb of this._handlers[event]) {
            try { cb(data, this); } catch (e) { console.error(`erro no evento ${event} do plugin ${this.name}:`, e); }
        }
        this.app?.emit(`plugin:${this.name}:${event}`, data);
    }

    // ===== ui (se tiver) =====
    renderUI(container) {
        if (this._ui) {
            if (typeof this._ui === 'string') {
                container.innerHTML += this._ui;
            } else if (typeof this._ui === 'function') {
                container.appendChild(this._ui(this));
            }
        }
        return this;
    }

    // ===== utilitários =====
    log(msg) {
        console.log(`[${this.name}] ${msg}`);
    }

    warn(msg) {
        console.warn(`[${this.name}] ⚠️ ${msg}`);
    }

    error(msg) {
        console.error(`[${this.name}] ❌ ${msg}`);
    }
}

export default plugin;
