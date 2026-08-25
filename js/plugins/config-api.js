// plugins/config-api.js
import { Plugin } from '../core/plugin.js';
import { store } from '../core/store.js';

export const configApiPlugin = new Plugin({
    name: 'config-api',
    deps: [],

    async init(p) {
        p._data = store.load('config-api', {
            key: '',
            endpoint: '/api/secure',
            timeout: 300
        });
        p.log('config-api carregada');
    },

    methods: {
        getKey() { return this._data.key || ''; },
                                          setKey(key) {
                                              this._data.key = key;
                                              store.save('config-api', this._data);
                                              this.emit('change', { key: 'key', value: key });
                                          },
                                          getEndpoint() { return this._data.endpoint; },
                                          setTimeout(ms) {
                                              this._data.timeout = ms;
                                              store.save('config-api', this._data);
                                          },
                                          getAll() { return { ...this._data }; }
    }
});
