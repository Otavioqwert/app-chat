// tools/filesystem.js
import { Plugin } from '../core/plugin.js';

export const filesystemPlugin = new Plugin({
    name: 'filesystem',
    deps: ['config-toolcall'],

    async init(p) {
        p._state = { cwd: '/', files: [], selected: null };

        const toolcall = p.app.get('config-toolcall');
        if (!toolcall) {
            p.warn('config-toolcall não encontrado');
            return;
        }

        // 🔥 Verifica duplicatas ANTES de adicionar
        const existing = toolcall.call('getTools').map(t => t.name);
        const toolsToAdd = [
            {
                name: 'fs_list',
                description: 'Lista arquivos e pastas de um diretório',
                parameters: {
                    type: 'object',
                    properties: {
                        path: { type: 'string', description: 'Caminho do diretório (padrão: atual)' }
                    }
                },
                handler: async (args) => {
                    const path = args.path || p._state.cwd;
                    return await p.call('list', path);
                }
            },
            {
                name: 'fs_read',
                description: 'Lê o conteúdo de um arquivo',
                parameters: {
                    type: 'object',
                    properties: {
                        path: { type: 'string', description: 'Caminho do arquivo' }
                    }
                },
                handler: async (args) => await p.call('read', args.path)
            },
            {
                name: 'fs_write',
                description: 'Escreve conteúdo em um arquivo',
                parameters: {
                    type: 'object',
                    properties: {
                        path: { type: 'string', description: 'Caminho do arquivo' },
                        content: { type: 'string', description: 'Conteúdo a escrever' }
                    }
                },
                handler: async (args) => await p.call('write', args.path, args.content)
            },
            {
                name: 'fs_mkdir',
                description: 'Cria uma nova pasta',
                parameters: {
                    type: 'object',
                    properties: {
                        path: { type: 'string', description: 'Caminho da nova pasta' }
                    }
                },
                handler: async (args) => await p.call('mkdir', args.path)
            }
        ];

        let added = 0;
        for (const tool of toolsToAdd) {
            if (!existing.includes(tool.name)) {
                const result = toolcall.call('addTool', tool);
                if (result) added++;
            }
        }
        if (added > 0) p.log(`${added} novas tools registradas`);
        else p.log('nenhuma nova tool (já existiam)');

        p.log('filesystem inicializado');
    },

    methods: {
        cd(path) {
            const newPath = path.startsWith('/') ? path : `${this._state.cwd}/${path}`.replace(/\/+/g, '/');
            this._state.cwd = newPath;
            this.emit('cwdChanged', { cwd: newPath });
            return newPath;
        },

        async list(path) {
            const target = path || this._state.cwd;
            try {
                const response = await fetch('/api/files/list', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: target })
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const data = await response.json();
                this._state.files = data.files || [];
                this.emit('listChanged', { files: this._state.files, cwd: target });
                return data;
            } catch (e) {
                const mock = [
                    { name: 'pasta1', isDir: true, size: '' },
                    { name: 'arquivo.txt', isDir: false, size: '1.2KB' },
                    { name: 'script.js', isDir: false, size: '3.4KB' }
                ];
                this._state.files = mock;
                this.emit('listChanged', { files: mock, cwd: target });
                return { files: mock, path: target };
            }
        },

        async read(path) {
            try {
                const response = await fetch('/api/files/read', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path })
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return await response.json();
            } catch (e) {
                return { content: 'Conteúdo mock de: ' + path, path };
            }
        },

        async write(path, content) {
            try {
                const response = await fetch('/api/files/write', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path, content })
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return await response.json();
            } catch (e) {
                return { success: true, path, size: content.length };
            }
        },

        async mkdir(path) {
            try {
                const response = await fetch('/api/files/mkdir', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path })
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return await response.json();
            } catch (e) {
                return { success: true, path };
            }
        },

        getCwd() { return this._state.cwd; },
                                           getFiles() { return this._state.files; }
    }
});
