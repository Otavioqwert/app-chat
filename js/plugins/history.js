// plugins/history.js
import { Plugin } from '../core/plugin.js';
import { store } from '../core/store.js';

export const historyPlugin = new Plugin({
    name: 'history',
    deps: [],

    async init(p) {
        const data = store.load('sessions', { sessoes: [], proximoId: 1 });
        p._data = data;
        p._activeId = null;

        // 🔥 _save definido aqui
        p._save = function() {
            store.save('sessions', this._data);
        };

        if (p._data.sessoes.length === 0) {
            const id = p._data.proximoId++;
            const sess = {
                ID: id,
                nome: `Chat ${id}`,
                fixado: false,
                mensagensInput: [],
                mensagensOutput: []
            };
            p._data.sessoes.push(sess);
            p._activeId = id;
            p._save();
            p.log('sessão inicial criada');
        } else {
            p._activeId = p._data.sessoes[0].ID;
            p.log(`histórico carregado (${p._data.sessoes.length} sessões)`);
        }
    },

    methods: {
        getSessions() {
            return this._data.sessoes;
        },

        getActive() {
            return this._data.sessoes.find(s => s.ID === this._activeId) || null;
        },

        setActive(id) {
            if (this._data.sessoes.some(s => s.ID === id)) {
                this._activeId = id;
                this._save();
                this.emit('activeChanged', { id });
                return true;
            }
            return false;
        },

        create(name) {
            const id = this._data.proximoId++;
            const sess = {
                ID: id,
                nome: name || `Chat ${id}`,
                fixado: false,
                mensagensInput: [],
                mensagensOutput: []
            };
            this._data.sessoes.push(sess);
            this._activeId = id;
            this._save();
            this.emit('created', { session: sess });
            return sess;
        },

        delete(id) {
            const idx = this._data.sessoes.findIndex(s => s.ID === id);
            if (idx === -1) return false;
            this._data.sessoes.splice(idx, 1);
            if (this._activeId === id) {
                const next = this._data.sessoes[0]?.ID || null;
                if (next) {
                    this._activeId = next;
                } else {
                    const nova = this.create();
                    this._activeId = nova.ID;
                }
            }
            this._save();
            this.emit('deleted', { id });
            return true;
        },

        rename(id, name) {
            const s = this._data.sessoes.find(s => s.ID === id);
            if (!s) return false;
            s.nome = name.trim() || s.nome;
            this._save();
            this.emit('renamed', { id, nome: s.nome });
            return true;
        },

        togglePin(id) {
            const s = this._data.sessoes.find(s => s.ID === id);
            if (!s) return false;
            s.fixado = !s.fixado;
            this._save();
            this.emit('pinned', { id, fixado: s.fixado });
            return true;
        },

        move(id, dir) {
            const idx = this._data.sessoes.findIndex(s => s.ID === id);
            if (idx === -1) return false;
            const newIdx = dir === 'up' ? idx - 1 : idx + 1;
            if (newIdx < 0 || newIdx >= this._data.sessoes.length) return false;
            [this._data.sessoes[idx], this._data.sessoes[newIdx]] = [this._data.sessoes[newIdx], this._data.sessoes[idx]];
            this._save();
            this.emit('moved', { id, newIdx });
            return true;
        },

        addMsg(id, text, type) {
            const s = this._data.sessoes.find(s => s.ID === id);
            if (!s) return false;
            if (type === 'input') s.mensagensInput.push(text);
            else s.mensagensOutput.push(text);
            this._save();
            this.emit('msgAdded', { id, text, type });
            return true;
        },

        getHistory(id) {
            const s = this._data.sessoes.find(s => s.ID === id);
            if (!s) return [];
            const hist = [];
            const max = Math.max(s.mensagensInput.length, s.mensagensOutput.length);
            for (let i = 0; i < max; i++) {
                if (i < s.mensagensInput.length) hist.push({ role: 'user', content: s.mensagensInput[i] });
                if (i < s.mensagensOutput.length) hist.push({ role: 'assistant', content: s.mensagensOutput[i] });
            }
            return hist;
        },

        search(term) {
            const lower = term.toLowerCase();
            const results = this._data.sessoes.filter(s => s.nome.toLowerCase().includes(lower));
            return [...results.filter(s => s.fixado), ...results.filter(s => !s.fixado)];
        }
    }
});
