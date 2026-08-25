// plugins/agent.js - plugin do agente

import { plugin } from '../core/plugin.js';

export const agentPlugin = new plugin({
    name: 'agent',
    desc: 'agente de IA com rag e pipeline',

    init(p) {
        p._mode = false;
        p._agent = null; // será injetado depois
        p._status = 'idle';
        p.log('plugin agent inicializado');
    },

    start(p) {
        // conecta com o agente real (vindo do main.js)
        p._agent = window.__agent || null;
        if (p._agent) {
            p._agent.mode = p._mode;
            p.log('agente conectado');
        } else {
            p.warn('agente não encontrado, aguardando...');
        }
    },

    // ===== métodos =====
    toggle() {
        this._mode = !this._mode;
        this.emit('modechange', { mode: this._mode });
        if (this._agent) this._agent.mode = this._mode;
        this.app?.setState('agent_mode', this._mode);
        this.log(this._mode ? 'ativado' : 'desativado');
        return this._mode;
    },

    getmode() {
        return this._mode;
    },

    setagent(agent) {
        this._agent = agent;
        if (agent) {
            agent.mode = this._mode;
            this.log('agente conectado via setagent');
        }
    },

    async process(msg, history) {
        if (!this._agent) {
            this.error('agente não disponível');
            throw new Error('agente não disponível');
        }
        if (!this._mode) {
            this.warn('agente desativado, envio normal');
            return null;
        }
        this._status = 'processing';
        this.emit('status', { status: 'processing' });
        try {
            const result = await this._agent.process(msg, history);
            this._status = 'done';
            this.emit('status', { status: 'done', result });
            return result;
        } catch (e) {
            this._status = 'error';
            this.emit('status', { status: 'error', error: e });
            throw e;
        }
    },

    // UI (botão)
    ui(p) {
        const btn = document.createElement('button');
        btn.id = 'agent_toggle';
        btn.textContent = p._mode ? '🤖 on' : '🤖 off';
        btn.className = p._mode ? 'agent-on' : 'agent-off';
        btn.addEventListener('click', () => {
            const mode = p.toggle();
            btn.textContent = mode ? '🤖 on' : '🤖 off';
            btn.className = mode ? 'agent-on' : 'agent-off';
        });
        p.on('modechange', ({ mode }) => {
            btn.textContent = mode ? '🤖 on' : '🤖 off';
            btn.className = mode ? 'agent-on' : 'agent-off';
        });
        return btn;
    }
});

export default agentPlugin;
