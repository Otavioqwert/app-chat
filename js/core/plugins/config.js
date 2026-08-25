// plugins/config.js - plugin de configuração

import { plugin } from '../core/plugin.js';
import { store } from '../core/store.js';

export const configPlugin = new plugin({
    name: 'config',
    desc: 'gerenciador de configurações',

    init(p) {
        p._data = store.load('config', {
            tokens: 8192,
            key: '',
            temperatura: 0.7,
            topP: 1,
            minK: 1,
            maxK: 50,
            minP: 0,
            maxP: 1,
            maxHistory: 20,
            timeout: 300
        });
        p.log('configurações carregadas');
    },

    start(p) {
        p.log('plugin config iniciado');
    },

    // métodos públicos
    get(key) {
        return this._data[key];
    },

    set(key, value) {
        this._data[key] = value;
        store.save('config', this._data);
        this.emit('change', { key, value });
        this.app?.setState('config', this._data);
    },

    getall() {
        return { ...this._data };
    },

    getkey() {
        return this._data.key || '';
    },

    setkey(key) {
        this.set('key', key);
    },

    // UI (opcional)
    ui(p) {
        const div = document.createElement('div');
        div.innerHTML = `
        <h4>⚙️ configurações</h4>
        <label>tokens: <input type="number" id="cfg_tokens" value="${p._data.tokens}" /></label>
        <label>temperatura: <input type="number" id="cfg_temp" value="${p._data.temperatura}" step="0.1" /></label>
        <button id="cfg_save">salvar</button>
        `;
        div.querySelector('#cfg_save').addEventListener('click', () => {
            const tokens = parseInt(div.querySelector('#cfg_tokens').value) || 8192;
            const temp = parseFloat(div.querySelector('#cfg_temp').value) || 0.7;
            p.set('tokens', tokens);
            p.set('temperatura', temp);
            p.log('config salva');
        });
        return div;
    }
});

export default configPlugin;
