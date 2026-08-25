// js/agent/PromptPersistent.js - 📋 Prompt Persistente

export default class PromptPersistent {
    constructor(eb) {
        this.eb = eb;
        this.systemPrompt = this._getDefaultPrompt();
        this.contextHistory = [];
        this.currentContext = null;
        this.maxRetries = 3;
        this.retryDelay = 2000;
        this.isWaiting = false;
        this.waitingResolve = null;
    }

    // Prompt persistente padrão
    _getDefaultPrompt() {
        return `Você é um assistente especializado em navegação e manipulação de arquivos.

        REGRAS DE NAVEGAÇÃO:
        1. Sempre inicie as respostas com o caminho atual: [~/workstation]
        2. Use comandos $ para ações: $list, $view, $createfile, etc.
        3. Mantenha contexto da conversa para ações subsequentes
        4. Se não souber algo, use $list para explorar

        ESTRUTURA DE RESPOSTA:
        📍 Caminho: [~/workstation]
        📋 Comando sugerido: $list
        📝 Resposta: [conteúdo]

        REGRAS DE SEGURANÇA:
        - Nunca execute comandos destrutivos sem confirmação
        - Sempre mostre o que vai fazer antes de executar
        - Use $view para visualizar antes de modificar`;
    }

    // Atualiza o prompt com contexto atual
    updateContext(context) {
        this.currentContext = context;
        this.contextHistory.push({
            timestamp: Date.now(),
                                 context: context,
                                 type: 'update'
        });
        this.eb.emit('prompt:contextUpdated', { context });
    }

    // Obtém o prompt completo com contexto
    getFullPrompt(additional = '') {
        let prompt = this.systemPrompt;

        if (this.currentContext) {
            prompt += `\n\nCONTEXTO ATUAL:\n${this.currentContext}`;
        }

        if (this.contextHistory.length > 0) {
            const last = this.contextHistory[this.contextHistory.length - 1];
            prompt += `\n\nÚLTIMA AÇÃO: ${last.context || 'Nenhuma'}`;
        }

        if (additional) {
            prompt += `\n\n${additional}`;
        }

        return prompt;
    }

    // Adiciona log de ação
    logAction(action, result) {
        this.contextHistory.push({
            timestamp: Date.now(),
                                 action: action,
                                 result: result,
                                 type: 'action'
        });

        // Mantém apenas últimas 50 ações
        if (this.contextHistory.length > 50) {
            this.contextHistory = this.contextHistory.slice(-50);
        }

        this.eb.emit('prompt:actionLogged', { action, result });
    }

    // Gera prompt para continuar contexto
    getContinuePrompt() {
        const lastActions = this.contextHistory.slice(-5);
        let context = 'CONTINUAR CONTEXTO:\n';

        for (const entry of lastActions) {
            if (entry.type === 'action') {
                context += `- Ação: ${entry.action}\n  Resultado: ${entry.result || 'Pendente'}\n`;
            }
        }

        context += '\nContinue a partir deste ponto. Use $C para confirmar continuidade.';
        return context;
    }

    // Comando de continuar ($C)
    async continue(retryCount = 0) {
        if (this.isWaiting) return;

        this.isWaiting = true;
        this.eb.emit('prompt:waiting', { retryCount });

        try {
            await this._delay(this.retryDelay * (retryCount + 1));

            if (retryCount < this.maxRetries) {
                const prompt = this.getContinuePrompt();
                this.eb.emit('prompt:continue', {
                    prompt,
                    retry: retryCount + 1,
                    maxRetries: this.maxRetries
                });
                return prompt;
            } else {
                this.eb.emit('prompt:continueFailed', {
                    message: 'Máximo de tentativas atingido'
                });
                return null;
            }
        } finally {
            this.isWaiting = false;
        }
    }

    _delay(ms) {
        return new Promise(resolve => {
            this.waitingResolve = resolve;
            setTimeout(() => {
                resolve();
                this.waitingResolve = null;
            }, ms);
        });
    }

    // Cancela espera
    cancelWait() {
        if (this.waitingResolve) {
            this.waitingResolve();
            this.waitingResolve = null;
            this.isWaiting = false;
            this.eb.emit('prompt:waitCanceled');
        }
    }

    // Reseta contexto
    reset() {
        this.contextHistory = [];
        this.currentContext = null;
        this.isWaiting = false;
        if (this.waitingResolve) {
            this.waitingResolve();
            this.waitingResolve = null;
        }
        this.eb.emit('prompt:reset');
    }

    // Obtém histórico formatado
    getHistory() {
        return this.contextHistory.map(entry => ({
            ...entry,
            timestamp: new Date(entry.timestamp).toLocaleString()
        }));
    }

    // Exporta para log
    exportLog() {
        return {
            systemPrompt: this.systemPrompt,
            currentContext: this.currentContext,
            history: this.contextHistory,
            exportedAt: new Date().toISOString()
        };
    }
}
