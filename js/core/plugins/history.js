// plugins/history.js - plugin de histórico (sessões)

import { plugin } from '../core/plugin.js';
import { store } from '../core/store.js';

export const historyPlugin = new plugin({
    name: 'history',
    desc: 'gerenciador de sessões e histórico',

    init(p) {
        p._data = store.load('sessions', { sessoes: [], proximoId: 1 });
        p._activeId = null;
        if (p._data.sessoes.length > 0) {
            p._activeId = p._data.sessoes[0].ID;
        } else {
            p.create();
        }
        p.log('histórico carregado');
    },

    // ===== métodos =====
    getall() {
        return this._data.sessoes;
    },

    getactive() {
        return this._data.sessoes.find(s => s.ID === this._activeId) || null;
    },

    setactive(id) {
        if (this._data.sessoes.some(s => s.ID === id)) {
            this._activeId = id;
            this._save();
            this.emit('activechange', { id });
            return true;
        }
        return false;
    },

    create(name) {
        const id = this._data.proximoId++;
        const sess = {
            ID: id,
            nome: name || `chat ${id}`,
            fixado: false,
            mensagensInput: [],
            mensagensOutput: []
        };
        this._data.sessoes.push(sess);
        this._activeId = id;
        this._save();
        this.emit('create', { session: sess });
        return sess;
    },

    delete(id) {
        const idx = this._data.sessoes.findIndex(s => s.ID === id);
        if (idx === -1) return false;
        this._data.sessoes.splice(idx, 1);
        if (this._activeId === id) {
            this._activeId = this._data.sessoes.length > 0 ? this._data.sessoes[0].ID : null;
            if (!this._activeId) this.create();
        }
        this._save();
        this.emit('delete', { id });
        return true;
    },

    rename(id, name) {
        const s = this._data.sessoes.find(s => s.ID === id);
        if (!s) return false;
        s.nome = name.trim() || s.nome;
        this._save();
        this.emit('rename', { id, name: s.nome });
        return true;
    },

    togglepin(id) {
        const s = this._data.sessoes.find(s => s.ID === id);
        if (!s) return false;
        s.fixado = !s.fixado;
        this._save();
        this.emit('pin', { id, fixado: s.fixado });
        return true;
    },

    addmsg(id, text, type) {
        const s = this._data.sessoes.find(s => s.ID === id);
        if (!s) return false;
        if (type === 'input') s.mensagensInput.push(text);
        else s.mensagensOutput.push(text);
        this._save();
        this.emit('addmsg', { id, text, type });
        return true;
    },

    gethistory(id) {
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

    // ===== privado =====
    _save() {
        store.save('sessions', this._data);
    },

    // UI
    ui(p) {
        const div = document.createElement('div');
        div.innerHTML = `<h4>📋 histórico (${p._data.sessoes.length} sessões)</h4>`;
        const list = document.createElement('ul');
        for (const s of p._data.sessoes) {
            const li = document.createElement('li');
            li.textContent = `${s.ID}: ${s.nome} (${s.mensagensInput.length + s.mensagensOutput.length} msgs)`;
            li.style.cursor = 'pointer';
            li.style.background = s.ID === p._activeId ? '#333' : 'transparent';
            li.addEventListener('click', () => p.setactive(s.ID));
            list.appendChild(li);
        }
        div.appendChild(list);
        const btn = document.createElement('button');
        btn.textContent = '+ novo';
        btn.addEventListener('click', () => {
            const sess = p.create();
            p.emit('new', { session: sess });
            div.querySelector('ul').appendChild(document.createElement('li')).textContent = `${sess.ID}: ${sess.nome}`;
        });
        div.appendChild(btn);
        return div;
    }
});

export default historyPlugin;
