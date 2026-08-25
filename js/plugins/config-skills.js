// plugins/config-skills.js
import { Plugin } from '../core/plugin.js';
import { store } from '../core/store.js';

export const configSkillsPlugin = new Plugin({
    name: 'config-skills',
    deps: [],

    async init(p) {
        p._data = store.load('config-skills', {
            rag: { enabled: true, topK: 5, temperature: 0.3, maxTokens: 500 },
            pipeline: { enabled: true, steps: ['rag', 'main', 'code'], parallel: false },
            codegen: { enabled: true, language: 'javascript', temperature: 0.4, maxTokens: 3000 },
            main: { temperature: 0.7, maxTokens: 2000 }
        });
        p.log('config-skills carregada');
    },

    methods: {
        get(skill) { return this._data[skill]; },
                                             set(skill, value) {
                                                 this._data[skill] = { ...this._data[skill], ...value };
                                                 store.save('config-skills', this._data);
                                                 this.emit('change', { skill, value });
                                             },
                                             getAll() { return { ...this._data }; }
    }
});
