// js/agent/ResponseLogger.js - 📝 Logger Interno com Fallback

export default class ResponseLogger {
    constructor(eb) {
        this.eb = eb;
        this.logs = [];
        this.pendingResponses = new Map();
        this.maxLogSize = 1000;
        this.fallbackMessages = [
            '⏳ Processando sua solicitação...',
            '🔄 Analisando o contexto...',
            '📁 Verificando arquivos...',
            '🧠 Pensando na melhor abordagem...',
            '⚙️ Preparando resposta...',
            '📝 Estruturando informação...',
            '🔍 Buscando dados relevantes...',
            '✨ Refinando resposta...',
            '💡 Gerando solução...',
            '🚀 Quase pronto...'
        ];
        this.fallbackIndex = 0;
    }

    // Inicia log de uma requisição
    startRequest(id, type, data) {
        const entry = {
            id: id || this._generateId(),
            type: type,
            startTime: Date.now(),
            status: 'pending',
            request: data,
            response: null,
            error: null,
            fallback: null,
            stages: [],
            endTime: null
        };

        this.logs.push(entry);
        this.pendingResponses.set(entry.id, entry);

        this.eb.emit('logger:requestStarted', { id: entry.id, type });

        return entry.id;
    }

    // Adiciona uma etapa do processo
    addStage(id, stage, data) {
        const entry = this.pendingResponses.get(id);
        if (!entry) return;

        entry.stages.push({
            stage: stage,
            data: data,
            timestamp: Date.now()
        });

        this.eb.emit('logger:stageAdded', { id, stage, data });
    }

    // Registra resposta (sucesso)
    registerResponse(id, response, model) {
        const entry = this.pendingResponses.get(id);
        if (!entry) return;

        entry.response = response;
        entry.status = 'completed';
        entry.model = model;
        entry.endTime = Date.now();
        entry.duration = entry.endTime - entry.startTime;

        this.pendingResponses.delete(id);
        this._pruneLogs();

        this.eb.emit('logger:responseRegistered', { id, response: response.substring(0, 100) + '...' });
    }

    // Registra erro (com fallback)
    registerError(id, error, fallback = null) {
        const entry = this.pendingResponses.get(id);
        if (!entry) return;

        entry.error = error;
        entry.status = 'error';
        entry.endTime = Date.now();
        entry.duration = entry.endTime - entry.startTime;

        // Gera fallback se não fornecido
        if (!fallback) {
            fallback = this._generateFallback(error);
        }
        entry.fallback = fallback;

        this.pendingResponses.delete(id);
        this._pruneLogs();

        this.eb.emit('logger:errorRegistered', { id, error: error.message, fallback });
    }

    // Gera fallback visual
    _generateFallback(error) {
        const fallback = this.fallbackMessages[this.fallbackIndex % this.fallbackMessages.length];
        this.fallbackIndex++;

        return {
            message: fallback,
            error: error.message || 'Erro desconhecido',
            timestamp: Date.now(),
            retry: this.fallbackIndex > 3
        };
    }

    // Obtém status de uma requisição
    getStatus(id) {
        const entry = this.pendingResponses.get(id) || this.logs.find(l => l.id === id);
        if (!entry) return null;

        return {
            id: entry.id,
            status: entry.status,
            duration: entry.duration || null,
            stages: entry.stages.length,
            hasResponse: !!entry.response,
            hasError: !!entry.error,
            hasFallback: !!entry.fallback
        };
    }

    // Obtém logs por tipo
    getLogsByType(type) {
        return this.logs.filter(l => l.type === type);
    }

    // Obtém logs recentes
    getRecentLogs(limit = 10) {
        return this.logs.slice(-limit);
    }

    // Obtém log completo
    getFullLog(id) {
        return this.logs.find(l => l.id === id) || this.pendingResponses.get(id) || null;
    }

    // Gera relatório
    getReport() {
        const total = this.logs.length;
        const completed = this.logs.filter(l => l.status === 'completed').length;
        const errors = this.logs.filter(l => l.status === 'error').length;
        const pending = this.pendingResponses.size;

        const avgDuration = completed > 0
        ? this.logs.filter(l => l.status === 'completed')
        .reduce((sum, l) => sum + (l.duration || 0), 0) / completed
        : 0;

        return {
            total,
            completed,
            errors,
            pending,
            avgDuration: Math.round(avgDuration),
            fallbackUsed: this.fallbackIndex,
            logSize: this.logs.length,
            pendingRequests: Array.from(this.pendingResponses.keys())
        };
    }

    // Exporta logs
    exportLogs() {
        return {
            logs: this.logs,
            pending: Array.from(this.pendingResponses.values()),
            report: this.getReport(),
            exportedAt: new Date().toISOString()
        };
    }

    // Limpa logs antigos
    _pruneLogs() {
        if (this.logs.length > this.maxLogSize) {
            this.logs = this.logs.slice(-this.maxLogSize);
        }
    }

    _generateId() {
        return 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
    }

    // Mostra fallback no UI
    showFallback(id) {
        const entry = this.pendingResponses.get(id) || this.logs.find(l => l.id === id);
        if (!entry || !entry.fallback) return null;

        this.eb.emit('logger:fallbackShown', {
            id,
            message: entry.fallback.message,
            error: entry.fallback.error
        });

        return entry.fallback;
    }
}
