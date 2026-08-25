// PM.js - Profile Manager
const K = 'chat_profiles', AK = 'chat_active_profile_id';

export default class PM {
    constructor(eb) {
        this.eb = eb;
        this.p = this.l();
        this.a = localStorage.getItem(AK) || null;
    }

    l() {
        try { const s = localStorage.getItem(K); if (s) { const p = JSON.parse(s); if (Array.isArray(p)) return p; } } catch(_) {}
        return [];
    }
    save() { localStorage.setItem(K, JSON.stringify(this.p)); }

    get() { return this.p; }
    getById(id) { return this.p.find(p => p.id === id) || null; }
    getActive() { return this.a ? this.getById(this.a) : null; }

    setActive(id) {
        this.a = id;
        if (id) localStorage.setItem(AK, id); else localStorage.removeItem(AK);
        this.eb.emit('profile:activeChanged', this.getActive());
    }

    create(d) {
        const p = {
            id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2,6),
            name: d.name?.trim() || 'Perfil',
            type: d.type === 'plan' ? 'plan' : 'prompt',
            model: d.model || '',
            config: { temperature: d.config?.temperature ?? .7, max_tokens: d.config?.max_tokens ?? 8192, top_p: d.config?.top_p ?? 1 },
            systemPrompt: d.systemPrompt || '',
            steps: d.steps || [],
            planFull: d.planFull || false,
        };
        this.p.push(p); this.save(); this.eb.emit('profile:created', p); return p;
    }

    update(id, d) {
        const i = this.p.findIndex(p => p.id === id); if (i === -1) return null;
        const e = this.p[i];
        const u = { ...e, name: d.name?.trim() || e.name, type: d.type || e.type, model: d.model ?? e.model, config: { ...e.config, ...d.config }, systemPrompt: d.systemPrompt ?? e.systemPrompt, steps: d.steps ?? e.steps, planFull: d.planFull ?? e.planFull };
        this.p[i] = u; this.save(); this.eb.emit('profile:updated', u); return u;
    }

    delete(id) {
        this.p = this.p.filter(p => p.id !== id); this.save();
        if (this.a === id) this.setActive(null);
        this.eb.emit('profile:deleted', id);
    }

    dup(id) {
        const o = this.getById(id); if (!o) return null;
        const c = { ...o, id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2,6), name: o.name + ' (cópia)' };
        this.p.push(c); this.save(); this.eb.emit('profile:created', c); return c;
    }

    defaultStep() {
        return { id: 'step_' + Date.now() + '_' + Math.random().toString(36).substr(2,6), prompt: '', temperature: .7, max_tokens: 8192 };
    }
}
