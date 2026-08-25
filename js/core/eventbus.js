// core/eventbus.js - Barramento de eventos central
export class EventBus {
    constructor() {
        this._events = {};
    }

    on(event, callback) {
        if (!this._events[event]) this._events[event] = [];
        this._events[event].push(callback);
        return () => this.off(event, callback);
    }

    off(event, callback) {
        if (!this._events[event]) return;
        this._events[event] = this._events[event].filter(fn => fn !== callback);
    }

    emit(event, data) {
        if (!this._events[event]) return;
        for (const cb of this._events[event]) {
            try { cb(data); } catch (e) { console.error(`Erro no evento "${event}":`, e); }
        }
    }
}
