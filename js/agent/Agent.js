// js/agent/Agent.js - 🤖 AI Agent Core (CORRIGIDO)
import RAG from './RAG.js';
import CodeGen from './CodeGen.js';
import Pipeline from './Pipeline.js';
import PromptPersistent from './PromptPersistent.js';
import ResponseLogger from './ResponseLogger.js';
import { AGENT_MODELS, AGENT_PARAMS, STORAGE_KEY } from './models.js';

export default class Agent {
    constructor(eb, cm, mm, sc, fileSystem) {
        this.eb = eb;
        this.cm = cm;
        this.mm = mm;
        this.sc = sc;
        this.fileSystem = fileSystem;

        this.params = this._loadSavedParams();
        this.rag = new RAG(eb, sc);
        this.rag.setParams(this.params.rag);

        if (this.fileSystem) {
            this.fileSystem.rag = this.rag;
        }

        this.codeGen = new CodeGen(eb, sc);
        this.codeGen.setParams(this.params.code);
        this.pipeline = new Pipeline(eb);
        this.promptPersistent = new PromptPersistent(eb);
        this.responseLogger = new ResponseLogger(eb);
        this.mode = false;
        this.attachedFolder = null;
        this.history = [];
        this.lastResponse = null;
        this.isProcessing = false;
        this._registerPipelineSteps();
    }

    _loadSavedParams() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                return {
                    rag: { ...AGENT_PARAMS.rag, ...parsed.rag },
                    main: { ...AGENT_PARAMS.main, ...parsed.main },
                    code: { ...AGENT_PARAMS.code, ...parsed.code }
                };
            }
        } catch (e) {}
        return JSON.parse(JSON.stringify(AGENT_PARAMS));
    }

    setParams(params) {
        this.params = {
            rag: { ...this.params.rag, ...params.rag },
            main: { ...this.params.main, ...params.main },
            code: { ...this.params.code, ...params.code }
        };
        this.rag.setParams(this.params.rag);
        this.codeGen.setParams(this.params.code);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.params)); } catch (e) {}
        this.eb.emit('agent:paramsChanged', { params: this.params });
    }

    _registerPipelineSteps() {
        this.pipeline.registerStep('rag', async (context) => {
            const { query, documents } = context;
            this.responseLogger.addStage(context.logId, 'rag', { query, docCount: documents.length });
            const result = await this.rag.generateContext(query, documents);
            this.promptPersistent.logAction('rag', result.context);
            return { ragContext: result };
        });
        this.pipeline.registerStep('main', async (context) => {
            const { query, history, ragContext, logId } = context;
            this.responseLogger.addStage(logId, 'main', { query });
            const result = await this._processMain(query, history, ragContext);
            this.promptPersistent.logAction('main', result.context);
            return { response: result };
        });
        this.pipeline.registerStep('code', async (context) => {
            const { query, response, ragContext, logId } = context;
            this.responseLogger.addStage(logId, 'code', { query });
            const result = await this.codeGen.generate(query, response, ragContext?.context);
            this.promptPersistent.logAction('code', result.code);
            return { code: result };
        });
    }

    toggleMode() {
        this.mode = !this.mode;
        this.eb.emit('agent:modeChanged', { mode: this.mode });
        return this.mode;
    }

    async attachFolder(path, files = []) {
        this.attachedFolder = path;
        const docs = await this.fileSystem.attachFolder(path, files);
        this.eb.emit('agent:folderAttached', { path, count: docs.length });
        return docs;
    }

    async process(message, history = []) {
        if (!this.mode) return this._normalProcess(message, history);
        if (this.isProcessing) {
            this.eb.emit('agent:alreadyProcessing');
            return null;
        }
        this.isProcessing = true;
        const logId = this.responseLogger.startRequest('agent', 'process', { message });
        this.eb.emit('agent:started', { message, logId });
        try {
            this.promptPersistent.updateContext(`Usuário perguntou: "${message}"`);
            if (message.trim() === '$C' || message.trim() === 'continue') {
                const continuePrompt = await this.promptPersistent.continue();
                if (continuePrompt) {
                    this.responseLogger.addStage(logId, 'continue', { prompt: continuePrompt });
                    const result = await this._processWithPrompt(continuePrompt, history, logId);
                    this.isProcessing = false;
                    return result;
                }
            }
            this.history = history;
            const documents = this.rag.search(message);
            const context = { query: message, history: history, documents: documents, ragContext: null, response: null, code: null, logId: logId, promptContext: this.promptPersistent.getFullPrompt(message) };
            const results = await this.pipeline.execute(['rag', 'main', 'code'], context);

            // 🔥 CONSTRÓI O RESULTADO
            let result = {
                response: results.main?.context || 'Sem resposta',
                code: results.code || null,
                files: results.code?.files || [],
                rag: results.rag || null,
                mode: 'agent',
                logId: logId
            };

            // 🔥 SE NÃO TIVER RESPOSTA MAS TIVER CÓDIGO, USA O CÓDIGO COMO RESPOSTA
            if ((!result.response || result.response === 'Sem resposta') && result.code) {
                let codeSnippet = '';
                if (typeof result.code === 'string') {
                    codeSnippet = result.code;
                } else if (result.code.code) {
                    codeSnippet = result.code.code;
                } else if (result.code.raw) {
                    codeSnippet = result.code.raw;
                } else {
                    codeSnippet = JSON.stringify(result.code, null, 2);
                }
                const preview = codeSnippet.length > 500 ? codeSnippet.substring(0, 500) + '\n... (truncado)' : codeSnippet;
                result.response = `✅ Código gerado com sucesso!\n\n\`\`\`\n${preview}\n\`\`\``;
            }

            this.responseLogger.registerResponse(logId, result.response, AGENT_MODELS.main.default);
            this.lastResponse = result;
            this.isProcessing = false;
            this.eb.emit('agent:finished', result);
            return result;
        } catch (error) {
            const fallback = this.responseLogger.registerError(logId, error);
            this.eb.emit('agent:error', { error, fallback, logId });
            this.eb.emit('agent:fallback', { message: fallback.message, error: error.message, logId });
            this.isProcessing = false;
            return {
                response: `⚠️ ${fallback.message}\n\nDetalhes: ${error.message}`,
                code: null,
                files: [],
                rag: null,
                mode: 'agent',
                error: error,
                fallback: fallback,
                logId: logId
            };
        }
    }

    async _processWithPrompt(prompt, history, logId) {
        const documents = this.rag.search(prompt);
        const context = { query: prompt, history: history, documents: documents, ragContext: null, response: null, code: null, logId: logId, promptContext: this.promptPersistent.getFullPrompt(prompt) };
        const results = await this.pipeline.execute(['rag', 'main', 'code'], context);
        return {
            response: results.main?.context || 'Continuando...',
            code: results.code || null,
            files: results.code?.files || [],
            rag: results.rag || null,
            mode: 'agent',
            logId: logId
        };
    }

    async _processMain(query, history, ragContext) {
        const model = this.params.mainModel || AGENT_MODELS.main.default;
        const params = this.params.main || AGENT_PARAMS.main;
        const systemPrompt = this.promptPersistent.getFullPrompt();
        const msgs = [{ role: 'system', content: systemPrompt }, ...history, { role: 'user', content: query }];
        if (ragContext && ragContext.context) {
            msgs.splice(1, 0, { role: 'system', content: `Contexto RAG:\n${ragContext.context}\n\nUse estas informações para responder com precisão.` });
        }
        const result = await this.sc.send(model, msgs, { temperature: params.temperature, max_tokens: params.max_tokens });
        return { context: result };
    }

    async _normalProcess(message, history) {
        const model = this.mm.getActive();
        const msgs = [...history, { role: 'user', content: message }];
        const result = await this.sc.send(model, msgs, { temperature: 0.7, max_tokens: 1000 });
        return { response: result, code: null, rag: null, mode: 'normal' };
    }

    async continueContext() { return await this.promptPersistent.continue(); }
    getLogs() { return this.responseLogger.getReport(); }
    getPromptHistory() { return this.promptPersistent.getHistory(); }
    resetContext() { this.promptPersistent.reset(); this.responseLogger = new ResponseLogger(this.eb); this.eb.emit('agent:contextReset'); }
    getMode() { return this.mode; }
    getRAG() { return this.rag; }
    getCodeGen() { return this.codeGen; }
    getPipeline() { return this.pipeline; }
    getProgress() { return this.pipeline.getProgress(); }
    getParams() { return this.params; }
    getLastResponse() { return this.lastResponse; }
    getLogger() { return this.responseLogger; }
    getPromptPersistent() { return this.promptPersistent; }
}
