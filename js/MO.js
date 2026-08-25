// MO.js - Modal Manager com suporte a chave hash
export default class MO {
    constructor(eb, pm, cm) {
        this.eb = eb;
        this.pm = pm;
        this.cm = cm;
        this.modal = document.getElementById('configModal');
        this.closeBtn = document.getElementById('modalClose');
        this.cancelBtn = document.getElementById('configCancel');
        this.saveBtn = document.getElementById('configSave');
        this.gear = document.getElementById('gearButton');

        // Botão limpar chave
        this.clearKeyBtn = document.getElementById('clearKeyBtn');
        this.keyStatus = document.getElementById('keyStatus');

        this.gear?.addEventListener('click', () => this.open());
        this.closeBtn?.addEventListener('click', () => this.close());
        this.cancelBtn?.addEventListener('click', () => this.close());
        this.saveBtn?.addEventListener('click', () => this.save());
        this.modal?.addEventListener('click', e => { if (e.target === this.modal) this.close(); });
        this.clearKeyBtn?.addEventListener('click', () => this.clearKey());
    }

    open() {
        this.populate();
        this.modal.classList.add('open');
        this.updateKeyStatus();
    }

    close() {
        this.modal.classList.remove('open');
    }

    populate() {
        const c = this.cm.c;
        document.getElementById('cfgTokens').value = c.tokens;
        // NÃO mostra a chave hash, mostra campo vazio
        document.getElementById('cfgKey').value = '';
        document.getElementById('cfgTemp').value = c.temperatura;
        document.getElementById('cfgTopP').value = c.topP;
        document.getElementById('cfgMinK').value = c.minK;
        document.getElementById('cfgMaxK').value = c.maxK;
        document.getElementById('cfgMinP').value = c.minP;
        document.getElementById('cfgMaxP').value = c.maxP;
        document.getElementById('cfgMaxHistory').value = c.maxHistory;
        document.getElementById('cfgTimeout').value = c.timeout;
    }

    updateKeyStatus() {
        const hasKey = !!this.cm.getKey();
        if (this.keyStatus) {
            this.keyStatus.textContent = hasKey ? '🔑' : '❌';
            this.keyStatus.style.color = hasKey ? '#4caf50' : '#ff4444';
        }
        if (this.clearKeyBtn) {
            this.clearKeyBtn.style.display = hasKey ? 'inline-block' : 'none';
        }
    }

    async save() {
        const keyInput = document.getElementById('cfgKey');
        const rawKey = keyInput.value.trim();

        // Se o usuário digitou uma chave, atualiza
        if (rawKey) {
            await this.cm.setKey(rawKey);
        }
        // Se o campo está vazio e não há chave em cache, mantém vazio
        // Se está vazio mas há chave em cache, mantém a chave existente

        const raw = {
            tokens: parseInt(document.getElementById('cfgTokens').value) || 8192,
            // key: NÃO salvar aqui, já foi tratado acima
            temperatura: parseFloat(document.getElementById('cfgTemp').value) || 0.7,
            topP: parseFloat(document.getElementById('cfgTopP').value) || 1,
            minK: parseInt(document.getElementById('cfgMinK').value) || 1,
            maxK: parseInt(document.getElementById('cfgMaxK').value) || 50,
            minP: parseFloat(document.getElementById('cfgMinP').value) || 0,
            maxP: parseFloat(document.getElementById('cfgMaxP').value) || 1,
            maxHistory: parseInt(document.getElementById('cfgMaxHistory').value) || 20,
            timeout: parseInt(document.getElementById('cfgTimeout').value) || 300,
        };
        this.cm.u(raw);
        this.updateKeyStatus();
        this.close();
    }

    clearKey() {
        if (confirm('Remover chave API da sessão atual?')) {
            this.cm.setKey('');
            this.updateKeyStatus();
            document.getElementById('cfgKey').value = '';
            // Toast opcional
            const toast = document.getElementById('toastContainer');
            if (toast) {
                // Você pode adicionar um toast aqui
            }
        }
    }
}
