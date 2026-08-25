// js/agent/RAG.js - 📚 Sistema RAG
import { AGENT_MODELS, AGENT_PARAMS } from './models.js';

export default class RAG {
    constructor(eb, sc) {
        this.eb = eb;
        this.sc = sc;
        this.documents = [];
        this.index = new Map();
        this.model = AGENT_MODELS.rag.default;
        this.params = { ...AGENT_PARAMS.rag };
    }

    setParams(params) {
        this.params = { ...this.params, ...params };
    }

    async loadFromFolder(path, files = []) {
        this.eb.emit('rag:loading', { path, count: files.length });
        for (const file of files) {
            const doc = await this._processFile(file);
            if (doc) {
                this.documents.push(doc);
                this._addToIndex(doc);
            }
        }
        this.eb.emit('rag:loaded', { path, total: this.documents.length });
        return this.documents;
    }

    async _processFile(file) {
        try {
            const content = file.content || await this._readFile(file.path);
            return {
                id: file.path,
                name: file.name,
                path: file.path,
                content: content,
                chunks: this._chunkText(content, 500),
                metadata: { size: file.size, modified: file.modified, type: file.type }
            };
        } catch (error) {
            console.error(`[RAG] Erro ao processar ${file.name}:`, error);
            return null;
        }
    }

    _chunkText(text, size) {
        const chunks = [];
        for (let i = 0; i < text.length; i += size) {
            chunks.push({ text: text.substring(i, i + size), start: i, end: Math.min(i + size, text.length) });
        }
        return chunks;
    }

    _addToIndex(doc) {
        const words = doc.content.toLowerCase().split(/\W+/);
        const wordSet = new Set(words.filter(w => w.length > 2));
        for (const word of wordSet) {
            if (!this.index.has(word)) this.index.set(word, new Set());
            this.index.get(word).add(doc.id);
        }
    }

    search(query, limit = 5) {
        const queryWords = query.toLowerCase().split(/\W+/).filter(w => w.length > 2);
        const scores = new Map();
        for (const word of queryWords) {
            const docs = this.index.get(word) || new Set();
            for (const docId of docs) {
                scores.set(docId, (scores.get(docId) || 0) + 1);
            }
        }
        const sorted = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]).slice(0, limit);
        return sorted.map(([docId]) => {
            const doc = this.documents.find(d => d.id === docId);
            return { ...doc, relevance: scores.get(docId), preview: doc ? doc.content.substring(0, 300) + '...' : '' };
        });
    }

    async generateContext(query, documents) {
        if (!documents || documents.length === 0) {
            return { context: '', documents: [] };
        }
        const prompt = `Com base nos seguintes documentos, extraia informações relevantes para a consulta:\n\nConsulta: ${query}\n\nDocumentos:\n${documents.map((d, i) => `[${i+1}] ${d.name}:\n${d.preview || d.content.substring(0, 500)}`).join('\n\n')}\n\nResuma as informações mais relevantes:`;
        try {
            const result = await this.sc.send(this.model, [
                { role: 'system', content: 'Você é um especialista em recuperação de informações e sumarização.' },
                { role: 'user', content: prompt }
            ], { temperature: this.params.temperature, max_tokens: this.params.max_tokens });
            return { context: result, documents: documents, count: documents.length };
        } catch (error) {
            console.error('[RAG] Erro ao gerar contexto:', error);
            return { context: documents.map(d => d.content).join('\n\n'), documents: documents, count: documents.length };
        }
    }

    async _readFile(path) {
        const response = await fetch('/api/files/read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path })
        });
        const data = await response.json();
        return data.content || '';
    }

    getDocuments() {
        return this.documents.map(d => ({ id: d.id, name: d.name, path: d.path, chunks: d.chunks.length }));
    }

    clear() {
        this.documents = [];
        this.index = new Map();
        this.eb.emit('rag:cleared');
    }
}
