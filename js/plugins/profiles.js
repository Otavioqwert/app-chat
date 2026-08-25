// plugins/profiles.js
import { Plugin } from '../core/plugin.js';
import { store } from '../core/store.js';

export const profilesPlugin = new Plugin({
    name: 'profiles',
    deps: [],

    async init(p) {
        const data = store.load('profiles', { profiles: [], activeId: null });
        p._data = data;

        p._save = function() {
            store.save('profiles', this._data);
        };

        p.log(`perfis carregados: ${data.profiles.length}`);
    },

    methods: {
        getProfiles() {
            return this._data.profiles;
        },

        getActive() {
            return this._data.profiles.find(p => p.id === this._data.activeId) || null;
        },

        setActive(id) {
            if (this._data.profiles.some(p => p.id === id)) {
                this._data.activeId = id;
                this._save();
                this.emit('activeChanged', { id });
                return true;
            }
            return false;
        },

        create(data) {
            const profile = {
                id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
                                         name: data.name?.trim() || 'Perfil',
                                         type: data.type === 'plan' ? 'plan' : 'prompt',
                                         model: data.model || '',
                                         config: {
                                             temperature: data.config?.temperature ?? 0.7,
                                             max_tokens: data.config?.max_tokens ?? 8192,
                                             top_p: data.config?.top_p ?? 1
                                         },
                                         systemPrompt: data.systemPrompt || '',
                                         steps: data.steps || [],
                                         planFull: data.planFull || false
            };
            this._data.profiles.push(profile);
            this._save();
            this.emit('created', { profile });
            return profile;
        },

        update(id, data) {
            const idx = this._data.profiles.findIndex(p => p.id === id);
            if (idx === -1) return null;
            const p = this._data.profiles[idx];
            const updated = {
                ...p,
                name: data.name?.trim() || p.name,
                                         type: data.type || p.type,
                                         model: data.model ?? p.model,
                                         config: { ...p.config, ...data.config },
                                         systemPrompt: data.systemPrompt ?? p.systemPrompt,
                                         steps: data.steps ?? p.steps,
                                         planFull: data.planFull ?? p.planFull
            };
            this._data.profiles[idx] = updated;
            this._save();
            this.emit('updated', { profile: updated });
            return updated;
        },

        delete(id) {
            const idx = this._data.profiles.findIndex(p => p.id === id);
            if (idx === -1) return false;
            this._data.profiles.splice(idx, 1);
            if (this._data.activeId === id) this._data.activeId = null;
            this._save();
            this.emit('deleted', { id });
            return true;
        },

        duplicate(id) {
            const original = this._data.profiles.find(p => p.id === id);
            if (!original) return null;
            const copy = {
                ...original,
                id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
                                         name: original.name + ' (cópia)'
            };
            this._data.profiles.push(copy);
            this._save();
            this.emit('created', { profile: copy });
            return copy;
        },

        defaultStep() {
            return { id: 'step_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6), prompt: '', temperature: 0.7, max_tokens: 8192 };
        }
    }
});
