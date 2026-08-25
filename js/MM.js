// MM.js - Model Manager
const K = 'chat_models', AK = 'chat_active_model';

export default class MM {
    constructor(eb) {
        this.eb = eb;
        this.m = [];
        this.a = null;
        this.load();

        // Elementos DOM
        this.el = {
            selector: document.getElementById('modelSelector'),
            display: document.getElementById('modelDisplay'),
            arrow: document.getElementById('modelArrow'),
            dropdown: document.getElementById('modelDropdown'),
        };
        if (this.el.selector) this._initUI();
    }

    load() {
        const st = localStorage.getItem(K);
        if (st) try { this.m = JSON.parse(st); if (!Array.isArray(this.m)) this.m = []; } catch(_) { this.m = []; }
        else this.m = ['openai/gpt-3.5-turbo', 'openai/gpt-4', 'anthropic/claude-3-haiku'];
        this.m = [...new Set(this.m)];
        this.save();
        const sa = localStorage.getItem(AK);
        this.a = (sa && this.m.includes(sa)) ? sa : (this.m[0] || null);
    }

    save() {
        localStorage.setItem(K, JSON.stringify(this.m));
        if (this.a) localStorage.setItem(AK, this.a);
    }

    get() { return this.m; }
    getActive() { return this.a; }

    setActive(m) {
        if (!this.m.includes(m)) return;
        this.a = m;
        localStorage.setItem(AK, m);
        this.eb.emit('model:activeChanged', m);
        this._updateDisplay();
    }

    add(m) {
        const t = m.trim();
        if (!t || this.m.includes(t)) return;
        this.m.push(t);
        this.save();
        this.eb.emit('model:added', t);
        this._renderDropdown();
    }

    remove(m) {
        this.m = this.m.filter(x => x !== m);
        if (this.a === m) this.a = this.m[0] || null;
        this.save();
        this.eb.emit('model:removed', m);
        this._renderDropdown();
        this._updateDisplay();
    }

    // ===== UI =====
    _initUI() {
        this._updateDisplay();
        this._renderDropdown();
        this.el.selector.addEventListener('click', (e) => {
            if (e.target === this.el.selector || e.target === this.el.arrow || e.target === this.el.display) {
                this._toggleDropdown();
            }
        });
        document.addEventListener('click', (e) => {
            if (!this.el.selector.contains(e.target)) this.el.dropdown.classList.remove('open');
        });
    }

    _toggleDropdown() {
        const isOpen = this.el.dropdown.classList.toggle('open');
        this.el.arrow.classList.toggle('open', isOpen);
        if (isOpen) this._renderDropdown();
    }

    _renderDropdown() {
        this.el.dropdown.innerHTML = '';
        // Opção "Adicionar"
        const addOpt = document.createElement('div');
        addOpt.className = 'model-option add-option';
        addOpt.textContent = '+ Adicionar';
        addOpt.addEventListener('click', (e) => {
            e.stopPropagation();
            const nome = prompt('Digite o nome do modelo (ex: openai/gpt-4):');
            if (nome) this.add(nome);
        });
            this.el.dropdown.appendChild(addOpt);

            if (this.m.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'model-option';
                empty.textContent = 'Nenhum modelo salvo';
                empty.style.color = '#888';
                empty.style.cursor = 'default';
                this.el.dropdown.appendChild(empty);
            } else {
                this.m.forEach(modelName => {
                    const option = document.createElement('div');
                    option.className = 'model-option';
                    const nameSpan = document.createElement('span');
                    nameSpan.textContent = modelName;
                    nameSpan.style.flex = '1';
                    const removeSpan = document.createElement('span');
                    removeSpan.className = 'remove-model';
                    removeSpan.textContent = '✕';
                    removeSpan.addEventListener('click', (e) => {
                        e.stopPropagation();
                        if (confirm(`Remover "${modelName}"?`)) this.remove(modelName);
                    });
                    option.appendChild(nameSpan);
                    option.appendChild(removeSpan);
                    option.addEventListener('click', (e) => {
                        if (e.target.classList.contains('remove-model')) return;
                        this.setActive(modelName);
                        this.el.dropdown.classList.remove('open');
                        this.el.arrow.classList.remove('open');
                    });
                    this.el.dropdown.appendChild(option);
                });
            }
    }

    _updateDisplay() {
        this.el.display.textContent = this.a || 'Model';
    }
}
