// js/agent/FileSystem.js - 📁 Sistema de Arquivos com Workstations

export default class FileSystem {
    constructor(eb, sessionId) {
        this.eb = eb;
        this.sessionId = sessionId;
        this.workstations = {};
        this.currentWorkstation = null;
        this.currentPath = '~';
        this.cache = new Map();
        this.bagOfWords = {};
        this.embeddingCache = new Map();
        this.MAX_CACHE_SIZE = 1028;
        this.rag = null; // Será definido pelo Agent
        this.createWorkstation(`workstation_${sessionId}`);
    }

    // ===== WORKSTATIONS =====
    createWorkstation(name) {
        const id = this._generateWorkstationId(name);
        if (!this.workstations[id]) {
            this.workstations[id] = {
                id: id,
                name: name,
                root: { type: 'folder', name: '~', path: '~', children: {}, created: Date.now(), modified: Date.now() },
                files: {},
                created: Date.now()
            };
            this._updateBagOfWords(id);
            this.eb.emit('fs:workstationCreated', { id, name, total: Object.keys(this.workstations).length });
            return this.workstations[id];
        }
        return this.workstations[id];
    }

    listWorkstations() {
        return Object.keys(this.workstations).map(id => ({
            id: id,
            name: this.workstations[id].name,
            files: Object.keys(this.workstations[id].files).length
        }));
    }

    switchWorkstation(id) {
        if (this.workstations[id]) {
            this.currentWorkstation = id;
            this.currentPath = '~';
            this.eb.emit('fs:workstationSwitched', { id, name: this.workstations[id].name });
            return true;
        }
        return false;
    }

    createWorkstationCommand(name = null) {
        const wsName = name || `workstation_${Date.now()}`;
        const ws = this.createWorkstation(wsName);
        return { success: true, id: ws.id, name: ws.name, total: Object.keys(this.workstations).length };
    }

    listWorkstationsCommand() {
        const list = this.listWorkstations();
        return { workstations: list, current: this.currentWorkstation, total: list.length };
    }

    switchWorkstationCommand(id) {
        const success = this.switchWorkstation(id);
        if (success) {
            return { success: true, id: id, name: this.workstations[id].name };
        }
        return { error: 'Workstation não encontrada' };
    }

    // ===== MÉTODO _resolvePath =====
    _resolvePath(path) {
        if (!path) return this.currentPath;
        if (path === '~' || path === '~/') return '~';
        if (path.startsWith('~/')) return path;
        if (path.startsWith('/')) return `~${path}`;
        if (path === '..') {
            const parts = this.currentPath.split('/').filter(p => p && p !== '~');
            parts.pop();
            return parts.length === 0 ? '~' : `~/${parts.join('/')}`;
        }
        if (this.currentPath === '~') return `~/${path}`;
        return `${this.currentPath}/${path}`;
    }

    // ===== MÉTODO listSync =====
    listSync(path = null) {
        const ws = this._getCurrentWorkstation();
        if (!ws) return [];

        const targetPath = path ? this._resolvePath(path) : this.currentPath;
        const folder = this._getFolder(ws, targetPath);

        if (!folder) return [];

        return Object.keys(folder.children).map(name => {
            const child = folder.children[name];
            const fullPath = targetPath === '~' ? `~/${name}` : `${targetPath}/${name}`;
            return {
                name: name,
                type: child.type,
                path: fullPath,
                isFolder: child.type === 'folder',
                id: child.id || null
            };
        });
    }

    // ===== CRUD DE ARQUIVOS =====
    async createFile(path, content = '') {
        const ws = this._getCurrentWorkstation();
        if (!ws) return { error: 'Nenhuma workstation ativa' };
        const fullPath = this._resolvePath(path);
        const fileName = fullPath.split('/').pop();
        const folderPath = fullPath.substring(0, fullPath.lastIndexOf('/')) || '~';
        const folder = this._getOrCreateFolder(ws, folderPath);
        if (!folder) return { error: 'Caminho inválido' };
        const fileId = this._generateFileId();
        const file = {
            id: fileId,
            name: fileName,
            path: fullPath,
            content: content || '',
            type: 'file',
            created: Date.now(),
            modified: Date.now(),
            size: content ? content.length : 0,
            metadata: { wordCount: this._countWords(content), lineCount: this._countLines(content), charCount: content ? content.length : 0 }
        };
        ws.files[fileId] = file;
        folder.children[fileName] = { type: 'file', id: fileId };
        this._updateBagOfWordsForFile(fileId, content);
        this.eb.emit('fs:fileCreated', { path: fullPath, file });
        this._updateCache(path, file);
        return { success: true, file, path: fullPath };
    }

    async createFolder(path) {
        const ws = this._getCurrentWorkstation();
        if (!ws) return { error: 'Nenhuma workstation ativa' };
        const fullPath = this._resolvePath(path);
        const folderName = fullPath.split('/').pop();
        const parentPath = fullPath.substring(0, fullPath.lastIndexOf('/')) || '~';
        const parent = this._getOrCreateFolder(ws, parentPath);
        if (!parent) return { error: 'Caminho inválido' };
        if (parent.children[folderName]) return { error: 'Pasta já existe' };
        parent.children[folderName] = { type: 'folder', path: fullPath, children: {} };
        this.eb.emit('fs:folderCreated', { path: fullPath });
        this._updateCache(fullPath, { type: 'folder' });
        return { success: true, path: fullPath };
    }

    async list(path = null) {
        const ws = this._getCurrentWorkstation();
        if (!ws) return { error: 'Nenhuma workstation ativa' };
        const targetPath = path ? this._resolvePath(path) : this.currentPath;
        const folder = this._getFolder(ws, targetPath);
        if (!folder) {
            const file = this._findFile(ws, targetPath);
            if (file) return { type: 'file', name: file.name, path: file.path, size: file.size, modified: file.modified };
            return { error: 'Caminho não encontrado' };
        }
        const items = Object.keys(folder.children).map(name => {
            const child = folder.children[name];
            const isFolder = child.type === 'folder';
            const fullPath = targetPath === '~' ? `~/${name}` : `${targetPath}/${name}`;
            return { name: name, type: child.type, path: fullPath, isFolder: isFolder, size: isFolder ? null : (ws.files[child.id]?.size || 0), modified: isFolder ? null : (ws.files[child.id]?.modified || null) };
        });
        items.sort((a, b) => { if (a.isFolder && !b.isFolder) return -1; if (!a.isFolder && b.isFolder) return 1; return a.name.localeCompare(b.name); });
        return { path: targetPath, items: items, count: items.length, isRoot: targetPath === '~' };
    }

    async view(path) {
        const ws = this._getCurrentWorkstation();
        if (!ws) return { error: 'Nenhuma workstation ativa' };
        const fullPath = this._resolvePath(path);
        const file = this._findFile(ws, fullPath);
        if (!file) return { error: 'Arquivo não encontrado' };
        await this._embedFile(file);
        return { file: { name: file.name, path: file.path, content: file.content, size: file.size, metadata: file.metadata, wordCount: file.metadata.wordCount, lineCount: file.metadata.lineCount }, embedding: this.embeddingCache.get(file.id) || null };
    }

    async searchCommand(query) {
        const results = await this.search(query);
        return { query: query, results: results, count: results.length };
    }

    // ===== 📎 ANEXAR PASTA REAL (COM SUPORTE A SUBPASTAS) =====
    async attachFolder(path, files = null) {
        this.attachedFolder = path;
        this.eb.emit('fs:attaching', { path });

        // Se não veio files, carrega do backend
        if (!files || files.length === 0) {
            try {
                const response = await fetch('/api/files/rag/load', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: path })
                });
                const data = await response.json();
                if (data.files && data.files.length > 0) {
                    files = data.files;
                } else {
                    this.eb.emit('fs:attachError', { path, error: 'Nenhum arquivo encontrado' });
                    return [];
                }
            } catch (e) {
                console.error('[FS] Erro ao carregar arquivos:', e);
                this.eb.emit('fs:attachError', { path, error: e.message });
                return [];
            }
        }

        // Carrega os arquivos no RAG (se tiver)
        if (this.rag && typeof this.rag.loadFromFolder === 'function') {
            const docs = await this.rag.loadFromFolder(path, files);
            this.eb.emit('fs:attached', { path, count: docs.length });
            return docs;
        }

        // Se não tiver RAG, só retorna os arquivos
        this.eb.emit('fs:attached', { path, count: files.length });
        return files;
    }

    getState() {
        const ws = this._getCurrentWorkstation();
        return {
            workstations: Object.keys(this.workstations).length,
            currentWorkstation: this.currentWorkstation,
            currentWorkstationName: ws ? ws.name : null,
            currentPath: this.currentPath,
            cacheSize: this.cache.size,
            bagOfWordsSize: ws ? Object.keys(this.bagOfWords[ws.id] || {}).length : 0
        };
    }

    getPath() {
        const ws = this._getCurrentWorkstation();
        return {
            path: this.currentPath,
            workstation: ws ? ws.name : null,
            files: ws ? Object.keys(ws.files).length : 0
        };
    }

    // ===== MÉTODOS INTERNOS =====
    _getCurrentWorkstation() {
        if (this.currentWorkstation) {
            return this.workstations[this.currentWorkstation];
        }
        const ids = Object.keys(this.workstations);
        if (ids.length > 0) {
            this.currentWorkstation = ids[0];
            return this.workstations[ids[0]];
        }
        return null;
    }

    _getFolder(ws, path) {
        if (path === '~') return ws.root;
        const parts = path.split('/').filter(p => p && p !== '~');
        let current = ws.root;
        for (const part of parts) {
            if (current.children && current.children[part]) {
                const child = current.children[part];
                if (child.type === 'folder') {
                    current = child;
                } else {
                    return null;
                }
            } else {
                return null;
            }
        }
        return current;
    }

    _getOrCreateFolder(ws, path) {
        if (path === '~') return ws.root;
        const parts = path.split('/').filter(p => p && p !== '~');
        let current = ws.root;
        for (const part of parts) {
            if (!current.children[part]) {
                current.children[part] = {
                    type: 'folder',
                    path: `${current.path}/${part}`.replace(/^~\/~/, '~'),
                    children: {}
                };
            }
            const child = current.children[part];
            if (child.type !== 'folder') return null;
            current = child;
        }
        return current;
    }

    _findFile(ws, path) {
        if (path === '~') return null;
        const parts = path.split('/').filter(p => p && p !== '~');
        let current = ws.root;
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            if (current.children && current.children[part]) {
                const child = current.children[part];
                if (i === parts.length - 1) {
                    if (child.type === 'file') {
                        return ws.files[child.id] || null;
                    }
                    return null;
                }
                if (child.type === 'folder') {
                    current = child;
                } else {
                    return null;
                }
            } else {
                return null;
            }
        }
        return null;
    }

    _generateWorkstationId(name) {
        const base = name.replace(/[^a-zA-Z0-9]/g, '_');
        let id = base;
        let counter = 1;
        while (this.workstations[id]) {
            id = `${base}_${counter}`;
            counter++;
        }
        return id;
    }

    _generateFileId() {
        return `file_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    }

    _updateCache(path, data) {
        this.cache.set(path, { data: data, timestamp: Date.now() });
        if (this.cache.size > 100) {
            const oldest = [...this.cache.entries()].sort((a, b) => a[1].timestamp - b[1].timestamp)[0];
            this.cache.delete(oldest[0]);
        }
    }

    _countWords(text) {
        if (!text) return 0;
        return text.split(/\s+/).filter(w => w.length > 0).length;
    }

    _countLines(text) {
        if (!text) return 0;
        return text.split('\n').length;
    }

    // ===== BAG OF WORDS =====
    _updateBagOfWords(workstationId) {
        const ws = this.workstations[workstationId];
        if (!ws) return;
        const bag = {};
        const files = Object.values(ws.files);
        for (const file of files) {
            if (file.content) {
                const words = this._extractWords(file.content);
                for (const word of words) {
                    if (!bag[word]) bag[word] = { count: 0, files: [] };
                    bag[word].count++;
                    if (!bag[word].files.includes(file.id)) bag[word].files.push(file.id);
                }
            }
        }
        this.bagOfWords[workstationId] = bag;
        this._pruneBagOfWords(workstationId);
    }

    _updateBagOfWordsForFile(fileId, content) {
        const ws = this._getCurrentWorkstation();
        if (!ws) return;
        const bag = this.bagOfWords[ws.id] || {};
        const words = this._extractWords(content);
        for (const word of words) {
            if (!bag[word]) bag[word] = { count: 0, files: [] };
            bag[word].count++;
            if (!bag[word].files.includes(fileId)) bag[word].files.push(fileId);
        }
        this.bagOfWords[ws.id] = bag;
        this._pruneBagOfWords(ws.id);
    }

    _extractWords(text) {
        if (!text) return [];
        const rawWords = text.toLowerCase()
        .replace(/[^a-záâãàéêíóôõúç\s]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 2);
        const stopWords = new Set([
            'para', 'uma', 'como', 'por', 'mas', 'com', 'sem', 'sobre',
            'entre', 'através', 'durante', 'dentro', 'fora', 'contra',
            'porque', 'então', 'quando', 'onde', 'quem', 'qual', 'cujo',
            'este', 'esta', 'esses', 'essas', 'aquele', 'aquela', 'aqueles',
            'muito', 'pouco', 'tanto', 'quanto', 'mais', 'menos', 'tão',
            'sim', 'não', 'já', 'ainda', 'sempre', 'nunca', 'talvez'
        ]);
        return rawWords.filter(w => !stopWords.has(w));
    }

    _pruneBagOfWords(workstationId) {
        const bag = this.bagOfWords[workstationId];
        if (!bag) return;
        const sorted = Object.entries(bag).sort((a, b) => b[1].count - a[1].count);
        if (sorted.length > this.MAX_CACHE_SIZE) {
            const pruned = {};
            for (let i = 0; i < this.MAX_CACHE_SIZE; i++) {
                pruned[sorted[i][0]] = sorted[i][1];
            }
            this.bagOfWords[workstationId] = pruned;
        }
    }

    // ===== EMBEDDINGS =====
    async _embedFile(file) {
        if (this.embeddingCache.has(file.id)) {
            return this.embeddingCache.get(file.id);
        }
        try {
            const response = await fetch('/api/embed', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: file.content.substring(0, 2048),
                                     model: 'perplexity/pplx-embed-v1-0.6b'
                })
            });
            if (response.ok) {
                const data = await response.json();
                const embedding = data.embedding || [];
                this.embeddingCache.set(file.id, embedding);
                return embedding;
            }
        } catch (error) {
            console.error('[FS] Erro ao gerar embedding:', error);
        }
        return null;
    }

    async search(query, limit = 5) {
        const ws = this._getCurrentWorkstation();
        if (!ws) return { error: 'Nenhuma workstation ativa' };
        const queryEmbedding = await this._embedText(query);
        if (!queryEmbedding) {
            return this._searchByBagOfWords(query, limit);
        }
        const scores = [];
        for (const file of Object.values(ws.files)) {
            const fileEmbedding = this.embeddingCache.get(file.id);
            if (fileEmbedding) {
                const similarity = this._cosineSimilarity(queryEmbedding, fileEmbedding);
                scores.push({ file, similarity });
            }
        }
        scores.sort((a, b) => b.similarity - a.similarity);
        return scores.slice(0, limit).map(s => ({ file: s.file, similarity: s.similarity, path: s.file.path }));
    }

    _searchByBagOfWords(query, limit = 5) {
        const ws = this._getCurrentWorkstation();
        if (!ws) return [];
        const queryWords = this._extractWords(query);
        const bag = this.bagOfWords[ws.id] || {};
        const scores = {};
        for (const word of queryWords) {
            const entry = bag[word];
            if (entry) {
                for (const fileId of entry.files) {
                    if (!scores[fileId]) scores[fileId] = 0;
                    scores[fileId] += entry.count;
                }
            }
        }
        const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]).slice(0, limit);
        return sorted.map(([fileId]) => {
            const file = ws.files[fileId];
            return { file: file, relevance: scores[fileId], path: file.path };
        });
    }

    _cosineSimilarity(a, b) {
        if (!a || !b || a.length !== b.length) return 0;
        let dot = 0, normA = 0, normB = 0;
        for (let i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            normA += a[i] * a[i];
            normB += b[i] * b[i];
        }
        if (normA === 0 || normB === 0) return 0;
        return dot / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    async _embedText(text) {
        try {
            const response = await fetch('/api/embed', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: text.substring(0, 2048), model: 'perplexity/pplx-embed-v1-0.6b' })
            });
            if (response.ok) {
                const data = await response.json();
                return data.embedding || null;
            }
        } catch (error) {
            console.error('[FS] Erro ao embeder texto:', error);
        }
        return null;
    }
}
