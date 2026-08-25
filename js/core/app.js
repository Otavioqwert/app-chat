// core/app.js
import { EventBus } from './eventbus.js';

class App extends EventBus {
    constructor() {
        super();
        this.plugins = {};
        this.ready = false;
        this._services = {};
    }

    register(plugin) {
        if (this.plugins[plugin.name]) {
            this.warn(`Plugin "${plugin.name}" já registrado, sobrescrevendo.`);
        }
        plugin.setApp(this);
        this.plugins[plugin.name] = plugin;
        return this;
    }

    get(name) {
        return this.plugins[name] || null;
    }

    inject(name, service) {
        this._services[name] = service;
        return this;
    }

    getService(name) {
        return this._services[name];
    }

    async start() {
        const names = Object.keys(this.plugins);
        for (const name of names) {
            const p = this.plugins[name];
            await p.init();
        }
        for (const name of names) {
            const p = this.plugins[name];
            await p.start();
        }
        this.ready = true;
        this.emit('app:ready');
        this.log('✅ App iniciado com plugins:', names.join(', '));
        return this;
    }

    log(...args) { console.log('[App]', ...args); }
    warn(...args) { console.warn('[App]', ...args); }
    error(...args) { console.error('[App]', ...args); }
}

const app = new App();
export default app;
