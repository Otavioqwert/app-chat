// plugins/config-toolcall.js
import { Plugin } from '../core/plugin.js';
import { store } from '../core/store.js';

export const configToolcallPlugin = new Plugin({
    name: 'config-toolcall',
    deps: [],

    async init(p) {
        const data = store.load('config-toolcall', {
            tools: [],
            enabled: false,
            maxToolCalls: 5
        });
        p._data = data;

        // 🔥 _save definido aqui
        p._save = function() {
            store.save('config-toolcall', this._data);
        };

        p.log(`tools carregadas: ${data.tools.length}`);
    },

    methods: {
        getTools() {
            return this._data.tools;
        },

        addTool(tool) {
            if (this._data.tools.some(t => t.name === tool.name)) {
                return false;
            }
            this._data.tools.push(tool);
            this._save();
            this.emit('toolAdded', { tool });
            this.log(`tool adicionada: ${tool.name}`);
            return true;
        },

        removeTool(name) {
            const idx = this._data.tools.findIndex(t => t.name === name);
            if (idx === -1) return false;
            this._data.tools.splice(idx, 1);
            this._save();
            this.emit('toolRemoved', { name });
            return true;
        },

        getTool(name) {
            return this._data.tools.find(t => t.name === name) || null;
        },

        setEnabled(enabled) {
            this._data.enabled = enabled;
            this._save();
            this.emit('enabledChanged', { enabled });
        },

        isEnabled() {
            return this._data.enabled;
        },

        setMaxToolCalls(max) {
            this._data.maxToolCalls = max;
            this._save();
        },

        getMaxToolCalls() {
            return this._data.maxToolCalls;
        },

        getAll() {
            return { ...this._data };
        }
    }
});
