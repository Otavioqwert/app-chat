// SM.js - Session Manager
const K = 'chat_sessions';

export default class SM {
    constructor(eb) {
        this.eb = eb; this.s = []; this.a = null; this.n = 1; this.load();
    }

    load() {
        const st = localStorage.getItem(K);
        if (st) try {
            const d = JSON.parse(st);
            if (d.sessoes && d.proximoId) {
                this.s = d.sessoes.map(s => ({ ...s, fixado: s.fixado || false, nome: s.nome || `Chat ${s.ID}` }));
                this.n = d.proximoId;
                if (this.s.length) this.a = this.s[0].ID;
                return;
            }
        } catch(_) {}
        this.create();
    }

    save() { localStorage.setItem(K, JSON.stringify({ sessoes: this.s, proximoId: this.n })); }

    get() { return this.s; }
    getActive() { return this.s.find(s => s.ID === this.a) || null; }

    setActive(id) { this.a = id; this.eb.emit('session:activeChanged', this.getActive()); this.save(); }

    create() {
        const s = { ID: this.n++, nome: `Chat ${this.n-1}`, fixado: false, mensagensInput: [], mensagensOutput: [] };
        this.s.push(s); this.a = s.ID; this.save(); this.eb.emit('session:created', s); return s;
    }

    delete(id) {
        this.s = this.s.filter(s => s.ID !== id);
        if (this.a === id) { this.a = this.s.length ? this.s[0].ID : null; if (!this.a) this.create(); }
        this.save(); this.eb.emit('session:deleted', id);
    }

    rename(id, name) { const s = this.s.find(s => s.ID === id); if (!s) return; s.nome = name.trim() || s.nome; this.save(); this.eb.emit('session:renamed', {id,name:s.nome}); }

    togglePin(id) { const s = this.s.find(s => s.ID === id); if (!s) return; s.fixado = !s.fixado; this.save(); this.eb.emit('session:pinned', {id,pinned:s.fixado}); }

    move(id, dir) {
        const i = this.s.findIndex(s => s.ID === id); if (i === -1) return;
        const ni = i + (dir === 'up' ? -1 : 1); if (ni < 0 || ni >= this.s.length) return;
        [this.s[i], this.s[ni]] = [this.s[ni], this.s[i]]; this.save(); this.eb.emit('session:moved', {id,newIndex:ni});
    }

    addMsg(id, text, type) {
        const s = this.s.find(s => s.ID === id); if (!s) return;
        if (type === 'input') s.mensagensInput.push(text); else s.mensagensOutput.push(text);
        this.save(); this.eb.emit('session:messageAdded', {id,text,type});
    }

    history(id) {
        const s = this.s.find(s => s.ID === id); if (!s) return [];
        const h = []; const m = Math.max(s.mensagensInput.length, s.mensagensOutput.length);
        for (let i=0; i<m; i++) {
            if (i < s.mensagensInput.length) h.push({role:'user', content:s.mensagensInput[i]});
            if (i < s.mensagensOutput.length) h.push({role:'assistant', content:s.mensagensOutput[i]});
        }
        return h;
    }

    search(t) {
        const l = t.toLowerCase();
        const f = this.s.filter(s => s.nome.toLowerCase().includes(l));
        return [...f.filter(s=>s.fixado), ...f.filter(s=>!s.fixado)];
    }
}
