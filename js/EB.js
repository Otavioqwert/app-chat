// EB.js - EventBus
export default class EB {
    constructor() { this.e = {}; }
    on(n, cb) { if (!this.e[n]) this.e[n] = []; this.e[n].push(cb); return () => this.off(n, cb); }
    off(n, cb) { if (!this.e[n]) return; this.e[n] = this.e[n].filter(f => f !== cb); }
    emit(n, d) { if (!this.e[n]) return; this.e[n].forEach(cb => cb(d)); }
}
