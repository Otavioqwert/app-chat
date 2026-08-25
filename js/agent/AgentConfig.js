// js/agent/AgentConfig.js - 🎛️ Configuração do Agente (sem CSS inline)

import { AGENT_PARAMS, AGENT_MODELS, STORAGE_KEY } from './models.js';

export default class AgentConfig {
    constructor(eb, agent) {
        this.eb = eb;
        this.agent = agent;
        this.params = JSON.parse(JSON.stringify(AGENT_PARAMS));
        this.models = JSON.parse(JSON.stringify(AGENT_MODELS));
        this._createUI();
        this._bindEvents();
    }

    _createUI() {
        // Botão
        this.btn = document.createElement('button');
        this.btn.id = 'agentConfigBtn';
        this.btn.textContent = '⚙️';
        this.btn.title = 'Configurar Agente';
        document.body.appendChild(this.btn);
        this.btn.addEventListener('click', () => this.open());

        // Modal
        this.modal = document.createElement('div');
        this.modal.id = 'agentConfigModal';
        this.modal.className = 'modal-overlay';

        this.modal.innerHTML = `
        <div class="modal-content">
        <span class="modal-close" id="closeConfigModal">&times;</span>
        <h2>⚙️ Configurações do Agente</h2>
        <p style="color:#888;font-size:13px;margin:0 0 16px 0;">Configure os parâmetros de cada etapa do pipeline</p>

        <!-- RAG -->
        <div class="config-card">
        <div class="config-card-header">
        <span class="config-card-title rag">📚 RAG</span>
        <span class="config-card-model">${this.models.rag.default}</span>
        </div>
        <div class="config-slider-group">
        <div class="slider-container">
        <label>Temperatura</label>
        <input type="range" id="ragTemp" min="0" max="1" step="0.05" value="${this.params.rag.temperature}" />
        <span class="slider-value" id="ragTempVal">${this.params.rag.temperature}</span>
        </div>
        <div class="slider-container">
        <label>Max Tokens</label>
        <input type="number" id="ragTokens" value="${this.params.rag.max_tokens}" min="50" max="2000" step="50" />
        </div>
        </div>
        </div>

        <!-- Main -->
        <div class="config-card">
        <div class="config-card-header">
        <span class="config-card-title main">🧠 Principal</span>
        <span class="config-card-model">${this.models.main.default}</span>
        </div>
        <div class="config-slider-group">
        <div class="slider-container">
        <label>Temperatura</label>
        <input type="range" id="mainTemp" min="0" max="1" step="0.05" value="${this.params.main.temperature}" />
        <span class="slider-value" id="mainTempVal">${this.params.main.temperature}</span>
        </div>
        <div class="slider-container">
        <label>Max Tokens</label>
        <input type="number" id="mainTokens" value="${this.params.main.max_tokens}" min="100" max="8000" step="100" />
        </div>
        </div>
        </div>

        <!-- Code -->
        <div class="config-card">
        <div class="config-card-header">
        <span class="config-card-title code">💻 Code Generator</span>
        <span class="config-card-model">${this.models.code.default}</span>
        </div>
        <div class="config-slider-group">
        <div class="slider-container">
        <label>Temperatura</label>
        <input type="range" id="codeTemp" min="0" max="1" step="0.05" value="${this.params.code.temperature}" />
        <span class="slider-value" id="codeTempVal">${this.params.code.temperature}</span>
        </div>
        <div class="slider-container">
        <label>Max Tokens</label>
        <input type="number" id="codeTokens" value="${this.params.code.max_tokens}" min="100" max="8000" step="100" />
        </div>
        </div>
        </div>

        <div class="modal-actions">
        <button class="reset-btn" id="resetConfigBtn">↺ Reset</button>
        <button class="save-btn" id="saveConfigBtn">💾 Salvar</button>
        </div>
        </div>
        `;
        document.body.appendChild(this.modal);
    }

    _bindEvents() {
        const closeBtn = document.getElementById('closeConfigModal');
        closeBtn?.addEventListener('click', () => this.close());

        this.modal?.addEventListener('click', (e) => {
            if (e.target === this.modal) this.close();
        });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.isOpen()) {
                    this.close();
                }
            });

            document.getElementById('saveConfigBtn')?.addEventListener('click', () => this.save());
            document.getElementById('resetConfigBtn')?.addEventListener('click', () => this.reset());

            this._setupSlider('ragTemp', 'ragTempVal');
            this._setupSlider('mainTemp', 'mainTempVal');
            this._setupSlider('codeTemp', 'codeTempVal');
    }

    _setupSlider(sliderId, displayId) {
        const slider = document.getElementById(sliderId);
        const display = document.getElementById(displayId);
        if (slider && display) {
            slider.addEventListener('input', () => {
                display.textContent = parseFloat(slider.value).toFixed(2);
            });
        }
    }

    open() {
        this._loadCurrentValues();
        this.modal.classList.add('open');
        document.body.style.overflow = 'hidden';
        this.eb.emit('agentConfig:opened');
    }

    close() {
        this.modal.classList.remove('open');
        document.body.style.overflow = '';
        this.eb.emit('agentConfig:closed');
    }

    isOpen() {
        return this.modal.classList.contains('open');
    }

    _loadCurrentValues() {
        const stages = ['rag', 'main', 'code'];
        for (const stage of stages) {
            const params = this.params[stage];
            const tempEl = document.getElementById(`${stage}Temp`);
            const tempValEl = document.getElementById(`${stage}TempVal`);
            const tokensEl = document.getElementById(`${stage}Tokens`);

            if (tempEl) tempEl.value = params.temperature;
            if (tempValEl) tempValEl.textContent = params.temperature;
            if (tokensEl) tokensEl.value = params.max_tokens;
        }
    }

    save() {
        const stages = ['rag', 'main', 'code'];
        for (const stage of stages) {
            const temp = parseFloat(document.getElementById(`${stage}Temp`).value);
            const tokens = parseInt(document.getElementById(`${stage}Tokens`).value);

            this.params[stage] = {
                temperature: temp,
                max_tokens: tokens
            };
        }

        if (this.agent) {
            this.agent.setParams(this.params);
        }

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.params));
        } catch (e) {}

        this.eb.emit('agentConfig:saved', { params: this.params });
        this._showToast('✅ Configurações salvas!');
        this.close();
    }

    reset() {
        this.params = JSON.parse(JSON.stringify(AGENT_PARAMS));
        this._loadCurrentValues();
        this.eb.emit('agentConfig:reset');
        this._showToast('↺ Configurações resetadas');
    }

    _showToast(message) {
        const toast = document.createElement('div');
        toast.textContent = message;
        toast.className = 'agent-toast success';
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.3s';
            setTimeout(() => toast.remove(), 300);
        }, 2000);
    }

    getParams() { return this.params; }
    getParamsFor(stage) { return this.params[stage] || AGENT_PARAMS[stage]; }
    getModelFor(stage) { return this.models[stage]?.default || AGENT_MODELS[stage]?.default; }
}
