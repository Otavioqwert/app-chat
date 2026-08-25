// plugins/config-model.js
import { Plugin } from '../core/plugin.js';
import { store } from '../core/store.js';

export const configModelPlugin = new Plugin({
    name: 'config-model',
    deps: [],

    async init(p) {
        const saved = store.load('config-model', {
            models: ['openai/gpt-3.5-turbo', 'openai/gpt-4', 'anthropic/claude-3-haiku'],
            active: null
        });
        p._data = saved;
        if (!p._data.active && p._data.models.length) {
            p._data.active = p._data.models[0];
        }
        p.log('config-model carregada');
    },

    methods: {
        getModels() { return this._data.models; },
                                            getActive() { return this._data.active; },
                                            setActive(model) {
                                                if (!this._data.models.includes(model)) return false;
                                                this._data.active = model;
                                                store.save('config-model', this._data);
                                                this.emit('change', { key: 'active', value: model });
                                                return true;
                                            },
                                            addModel(model) {
                                                const trimmed = model.trim();
                                                if (!trimmed || this._data.models.includes(trimmed)) return false;
                                                this._data.models.push(trimmed);
                                                store.save('config-model', this._data);
                                                this.emit('change', { key: 'models', value: this._data.models });
                                                return true;
                                            },
                                            removeModel(model) {
                                                const idx = this._data.models.indexOf(model);
                                                if (idx === -1) return false;
                                                this._data.models.splice(idx, 1);
                                                if (this._data.active === model) {
                                                    this._data.active = this._data.models[0] || null;
                                                }
                                                store.save('config-model', this._data);
                                                this.emit('change', { key: 'models', value: this._data.models });
                                                return true;
                                            }
    }
});
