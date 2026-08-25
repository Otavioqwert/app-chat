// PMM.js - Profile Modal Manager (DOM puro)
export default class PMM {
    constructor(eb, pm, cm, toast) {
        this.eb = eb;
        this.pm = pm;
        this.cm = cm;
        this.toast = toast;
        this.modal = null;
        this.currentId = null;
        this.currentSteps = [];

        this.eb.on('ui:openProfileManager', () => this.open());
    }

    // ===== ABRIR/FECHAR =====
    open() {
        if (this.modal) return;
        this.modal = this._createOverlay();
        document.body.appendChild(this.modal);
        this.renderList();
    }

    close() {
        if (this.modal) {
            this.modal.remove();
            this.modal = null;
        }
        this.currentId = null;
        this.currentSteps = [];
    }

    _createOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay profile-modal-overlay';
        Object.assign(overlay.style, {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: '10001',
        });
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) this.close();
        });
            return overlay;
    }

    _createContent(inner) {
        const wrapper = document.createElement('div');
        wrapper.className = 'modal-content';
        wrapper.style.cssText = 'max-width:800px;width:90%;max-height:85vh;overflow-y:auto;padding:20px;background:#222;color:#eee;border-radius:8px;';
        wrapper.appendChild(inner);
        return wrapper;
    }

    // ===== LISTA =====
    renderList() {
        if (!this.modal) return;
        const container = document.createElement('div');
        container.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

        // Header
        const header = document.createElement('div');
        header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
        const title = document.createElement('h2');
        title.textContent = '📋 Gerenciar Perfis';
        title.style.margin = '0';
        header.appendChild(title);

        const closeBtn = document.createElement('span');
        closeBtn.textContent = '×';
        closeBtn.style.cssText = 'font-size:28px;cursor:pointer;color:#aaa;';
        closeBtn.addEventListener('click', () => this.close());
        header.appendChild(closeBtn);
        container.appendChild(header);

        // Lista
        const list = document.createElement('div');
        list.id = 'profileList';
        list.style.cssText = 'display:flex;flex-direction:column;gap:4px;';

        const profiles = this.pm.get();
        const activeId = this.pm.a;

        if (profiles.length === 0) {
            const empty = document.createElement('p');
            empty.textContent = 'Nenhum perfil criado.';
            empty.style.cssText = 'color:#888;text-align:center;';
            list.appendChild(empty);
        } else {
            profiles.forEach(p => {
                const item = document.createElement('div');
                item.style.cssText = `
                display:flex;align-items:center;justify-content:space-between;
                padding:8px 12px;margin-bottom:4px;
                background:${p.id === activeId ? '#1e3a2e' : '#2a2a2a'};
                border-radius:4px;
                border-left:4px solid ${p.id === activeId ? '#4caf50' : p.type === 'plan' ? '#ffaa44' : '#4a8af4'};
                `;

                const left = document.createElement('div');
                left.style.cssText = 'display:flex;align-items:center;gap:8px;flex:1;';

                const name = document.createElement('span');
                name.textContent = p.name;
                name.style.fontWeight = 'bold';
                left.appendChild(name);

                const badge = document.createElement('span');
                badge.textContent = p.type === 'plan' ? '🔀 Pipeline' : '💬 Rápido';
                badge.style.cssText = `
                font-size:11px;padding:2px 8px;border-radius:12px;
                background:${p.type === 'plan' ? '#ffaa4422' : '#4a8af422'};
                color:${p.type === 'plan' ? '#ffaa44' : '#4a8af4'};
                `;
                left.appendChild(badge);

                if (p.id === activeId) {
                    const activeBadge = document.createElement('span');
                    activeBadge.textContent = '✅ ATIVO';
                    activeBadge.style.cssText = 'font-size:11px;color:#4caf50;';
                    left.appendChild(activeBadge);
                }

                const actions = document.createElement('div');
                actions.style.cssText = 'display:flex;gap:4px;';

                const btnToggle = this._createActionBtn(
                    p.id === activeId ? 'Desativar' : 'Ativar',
                    () => {
                        if (p.id === activeId) this.pm.setActive(null);
                        else this.pm.setActive(p.id);
                        this.renderList();
                    }
                );
                const btnEdit = this._createActionBtn('✏️', () => this.openEditor(p.id));
                const btnDup = this._createActionBtn('📋', () => {
                    this.pm.dup(p.id);
                    this.renderList();
                });
                const btnDel = this._createActionBtn('✕', () => {
                    if (confirm(`Excluir "${p.name}"?`)) {
                        this.pm.delete(p.id);
                        this.renderList();
                    }
                });
                btnDel.style.color = '#ff4444';
                btnDel.style.borderColor = '#ff4444';

                actions.append(btnToggle, btnEdit, btnDup, btnDel);
                item.append(left, actions);
                list.appendChild(item);
            });
        }

        container.appendChild(list);

        const addBtn = document.createElement('button');
        addBtn.textContent = '+ Novo Perfil';
        addBtn.className = 'primary';
        addBtn.style.cssText = 'margin-top:16px;padding:8px 16px;border:1px solid #4a8af4;background:#1a4a7a;color:#fff;border-radius:4px;cursor:pointer;';
        addBtn.addEventListener('click', () => this.openEditor());
        container.appendChild(addBtn);

        this.modal.innerHTML = '';
        this.modal.appendChild(this._createContent(container));
    }

    _createActionBtn(label, handler) {
        const btn = document.createElement('button');
        btn.textContent = label;
        btn.style.cssText = `
        padding:2px 8px;border:1px solid #555;border-radius:4px;
        background:transparent;color:#ddd;cursor:pointer;
        font-size:14px;
        `;
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            handler();
        });
        return btn;
    }

    // ===== EDITOR =====
    openEditor(profileId = null) {
        this.currentId = profileId;
        const profile = profileId ? this.pm.getById(profileId) : null;
        this.currentSteps = profile?.steps?.map(s => ({ ...s })) || [];

        if (!this.modal) return;
        const content = this._buildEditor(profile);
        this.modal.innerHTML = '';
        this.modal.appendChild(content);
        this._bindEditor(profile);
    }

    _buildEditor(profile) {
        const isNew = !profile;
        const p = profile || {};

        const wrapper = document.createElement('div');
        wrapper.className = 'modal-content';
        wrapper.style.cssText = 'max-width:700px;width:90%;max-height:90vh;overflow-y:auto;padding:20px;background:#222;color:#eee;border-radius:8px;';

        // Header
        const header = document.createElement('div');
        header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;';
        const title = document.createElement('h2');
        title.textContent = isNew ? 'Novo Perfil' : `Editar "${p.name}"`;
        title.style.margin = '0';
        header.appendChild(title);
        const closeBtn = document.createElement('span');
        closeBtn.textContent = '×';
        closeBtn.style.cssText = 'font-size:28px;cursor:pointer;color:#aaa;';
        closeBtn.addEventListener('click', () => this.close());
        header.appendChild(closeBtn);
        wrapper.appendChild(header);

        const form = document.createElement('form');
        form.id = 'profileEditForm';

        // Nome
        const nameGroup = this._fieldGroup('Nome', 'text', 'profileName', p.name || '');
        form.appendChild(nameGroup);

        // Tipo
        const typeGroup = this._fieldGroup('Tipo', 'select', 'profileType', p.type || 'prompt', ['prompt', 'plan'], ['Configuração Rápida', 'Pipeline']);
        form.appendChild(typeGroup);

        // System Prompt
        const sysGroup = this._fieldGroup('Prompt de Sistema (Instrução)', 'textarea', 'systemPrompt', p.systemPrompt || '', null, null, 3);
        form.appendChild(sysGroup);

        // Modelo
        const modelGroup = this._fieldGroup('Modelo (opcional)', 'text', 'profileModel', p.model || '');
        form.appendChild(modelGroup);

        // Configurações
        const configGrid = document.createElement('div');
        configGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin:12px 0;';
        configGrid.appendChild(this._fieldGroup('Temperatura', 'number', 'profileTemp', p.config?.temperature ?? 0.7, null, null, null, { step: 0.1, min: 0, max: 2 }));
        configGrid.appendChild(this._fieldGroup('Tokens', 'number', 'profileTokens', p.config?.max_tokens ?? 8192, null, null, null, { min: 1 }));
        configGrid.appendChild(this._fieldGroup('Top P', 'number', 'profileTopP', p.config?.top_p ?? 1.0, null, null, null, { step: 0.05, min: 0, max: 1 }));
        form.appendChild(configGrid);

        // Seção Plan
        const planSection = document.createElement('div');
        planSection.style.display = p.type === 'plan' ? 'block' : 'none';
        planSection.id = 'planSection';

        const fullCheck = document.createElement('label');
        fullCheck.style.cssText = 'display:flex;align-items:center;gap:8px;margin:8px 0;cursor:pointer;';
        const fullInput = document.createElement('input');
        fullInput.type = 'checkbox';
        fullInput.id = 'planFull';
        fullInput.checked = p.planFull || false;
        fullCheck.appendChild(fullInput);
        fullCheck.appendChild(document.createTextNode(' Modo Acumulativo'));
        planSection.appendChild(fullCheck);

        const stepsContainer = document.createElement('div');
        stepsContainer.id = 'stepsContainer';
        stepsContainer.style.cssText = 'border-top:1px solid #444;padding-top:12px;margin-top:8px;';
        const stepsTitle = document.createElement('h4');
        stepsTitle.textContent = 'Etapas do Pipeline';
        stepsTitle.style.margin = '0 0 8px 0';
        stepsContainer.appendChild(stepsTitle);

        const stepsList = document.createElement('div');
        stepsList.id = 'stepsList';
        stepsList.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
        stepsContainer.appendChild(stepsList);

        const addStepBtn = document.createElement('button');
        addStepBtn.type = 'button';
        addStepBtn.textContent = '+ Adicionar Etapa';
        addStepBtn.style.cssText = 'margin-top:8px;padding:4px 12px;background:#2a2a2a;border:1px solid #555;border-radius:4px;color:#ddd;cursor:pointer;';
        addStepBtn.addEventListener('click', () => {
            this.currentSteps.push(this.pm.defaultStep());
            this._renderSteps(stepsList);
        });
        stepsContainer.appendChild(addStepBtn);

        planSection.appendChild(stepsContainer);
        form.appendChild(planSection);

        // Ações
        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;justify-content:flex-end;gap:12px;margin-top:20px;border-top:1px solid #444;padding-top:15px;';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = 'Cancelar';
        cancelBtn.style.cssText = 'padding:6px 16px;background:#2a2a2a;border:1px solid #555;border-radius:4px;color:#eee;cursor:pointer;';
        cancelBtn.addEventListener('click', () => this.close());
        actions.appendChild(cancelBtn);

        const saveBtn = document.createElement('button');
        saveBtn.type = 'submit';
        saveBtn.textContent = 'Salvar';
        saveBtn.className = 'primary';
        saveBtn.style.cssText = 'padding:6px 16px;background:#1a4a7a;border:1px solid #4a8af4;border-radius:4px;color:#fff;cursor:pointer;';
        actions.appendChild(saveBtn);

        form.appendChild(actions);
        wrapper.appendChild(form);

        // Renderiza steps se for plan
        if (p.type === 'plan') {
            setTimeout(() => this._renderSteps(stepsList), 0);
        }

        // Evento de mudança de tipo
        const typeSelect = typeGroup.querySelector('select');
        typeSelect.addEventListener('change', () => {
            planSection.style.display = typeSelect.value === 'plan' ? 'block' : 'none';
            if (typeSelect.value === 'plan') {
                // Garante que ao menos uma etapa exista
                if (this.currentSteps.length === 0) {
                    this.currentSteps.push(this.pm.defaultStep());
                }
                this._renderSteps(stepsList);
            }
        });

        return wrapper;
    }

    _fieldGroup(label, type, id, value, options = null, optionLabels = null, rows = 1, attrs = {}) {
        const group = document.createElement('div');
        group.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-bottom:8px;';

        const lbl = document.createElement('label');
        lbl.textContent = label;
        lbl.htmlFor = id;
        lbl.style.fontWeight = 'bold';
        group.appendChild(lbl);

        let input;
        if (type === 'textarea') {
            input = document.createElement('textarea');
            input.rows = rows || 2;
            input.value = value || '';
            input.style.cssText = 'width:100%;padding:6px;border-radius:4px;border:1px solid #555;background:#1e1e1e;color:#eee;resize:vertical;';
        } else if (type === 'select') {
            input = document.createElement('select');
            input.style.cssText = 'width:100%;padding:6px;border-radius:4px;border:1px solid #555;background:#1e1e1e;color:#eee;';
            options.forEach((opt, idx) => {
                const option = document.createElement('option');
                option.value = opt;
                option.textContent = optionLabels ? optionLabels[idx] : opt;
                if (opt === value) option.selected = true;
                input.appendChild(option);
            });
        } else {
            input = document.createElement('input');
            input.type = type;
            input.value = value ?? '';
            input.style.cssText = 'width:100%;padding:6px;border-radius:4px;border:1px solid #555;background:#1e1e1e;color:#eee;';
            Object.keys(attrs).forEach(k => input[k] = attrs[k]);
        }
        input.id = id;
        group.appendChild(input);
        return group;
    }

    _renderSteps(container) {
        container.innerHTML = '';
        if (this.currentSteps.length === 0) {
            const empty = document.createElement('p');
            empty.textContent = 'Nenhuma etapa. Adicione uma.';
            empty.style.cssText = 'color:#888;text-align:center;';
            container.appendChild(empty);
            return;
        }

        this.currentSteps.forEach((step, index) => {
            const div = document.createElement('div');
            div.style.cssText = 'background:#1e1e1e;border:1px solid #333;border-radius:4px;padding:8px;margin-bottom:4px;';

            const header = document.createElement('div');
            header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;';
            const label = document.createElement('span');
            label.textContent = `Etapa ${index+1}`;
            label.style.fontWeight = 'bold';
            label.style.color = '#aaa';
            header.appendChild(label);

            const btns = document.createElement('div');
            const up = document.createElement('button');
            up.type = 'button';
            up.textContent = '⬆';
            up.style.cssText = 'background:transparent;border:1px solid #555;border-radius:4px;padding:2px 6px;color:#ddd;cursor:pointer;';
            up.addEventListener('click', () => {
                if (index > 0) {
                    [this.currentSteps[index], this.currentSteps[index-1]] = [this.currentSteps[index-1], this.currentSteps[index]];
                    this._renderSteps(container);
                }
            });
            const down = document.createElement('button');
            down.type = 'button';
            down.textContent = '⬇';
            down.style.cssText = 'background:transparent;border:1px solid #555;border-radius:4px;padding:2px 6px;color:#ddd;cursor:pointer;';
            down.addEventListener('click', () => {
                if (index < this.currentSteps.length - 1) {
                    [this.currentSteps[index], this.currentSteps[index+1]] = [this.currentSteps[index+1], this.currentSteps[index]];
                    this._renderSteps(container);
                }
            });
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.textContent = '✕';
            rm.style.cssText = 'background:transparent;border:1px solid #ff4444;border-radius:4px;padding:2px 6px;color:#ff4444;cursor:pointer;';
            rm.addEventListener('click', () => {
                this.currentSteps.splice(index, 1);
                this._renderSteps(container);
            });
            btns.append(up, down, rm);
            header.appendChild(btns);
            div.appendChild(header);

            // Prompt
            const promptGroup = this._fieldGroup('Prompt', 'textarea', `stepPrompt_${index}`, step.prompt || '', null, null, 2);
            const promptTextarea = promptGroup.querySelector('textarea');
            promptTextarea.addEventListener('input', () => {
                this.currentSteps[index].prompt = promptTextarea.value;
            });
            div.appendChild(promptGroup);

            // Parâmetros
            const params = document.createElement('div');
            params.style.cssText = 'display:flex;gap:12px;margin-top:4px;';
            const tempGroup = this._fieldGroup('Temp.', 'number', `stepTemp_${index}`, step.temperature ?? 0.7, null, null, null, { step: 0.1, min: 0, max: 2 });
            const tempInput = tempGroup.querySelector('input');
            tempInput.addEventListener('input', () => {
                this.currentSteps[index].temperature = parseFloat(tempInput.value) || 0.7;
            });
            const tokenGroup = this._fieldGroup('Tokens', 'number', `stepTokens_${index}`, step.max_tokens ?? 8192, null, null, null, { min: 1 });
            const tokenInput = tokenGroup.querySelector('input');
            tokenInput.addEventListener('input', () => {
                this.currentSteps[index].max_tokens = parseInt(tokenInput.value) || 8192;
            });
            params.append(tempGroup, tokenGroup);
            div.appendChild(params);

            container.appendChild(div);
        });
    }

    _bindEditor(profile) {
        const form = document.getElementById('profileEditForm');
        if (!form) return;

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('profileName').value.trim();
            if (!name) {
                alert('Nome é obrigatório.');
                return;
            }
            const type = document.getElementById('profileType').value;
            const systemPrompt = document.getElementById('systemPrompt').value.trim();
            const model = document.getElementById('profileModel').value.trim();
            const config = {
                temperature: parseFloat(document.getElementById('profileTemp').value) || 0.7,
                              max_tokens: parseInt(document.getElementById('profileTokens').value) || 8192,
                              top_p: parseFloat(document.getElementById('profileTopP').value) || 1.0,
            };
            let planFull = false;
            let steps = [];
            if (type === 'plan') {
                planFull = document.getElementById('planFull').checked;
                steps = this.currentSteps.map(s => ({ ...s }));
            }

            const data = { name, type, config, systemPrompt, model, steps, planFull };
            if (this.currentId) {
                this.pm.update(this.currentId, data);
                this.toast?.show('Perfil atualizado.', 'success', 2000);
            } else {
                this.pm.create(data);
                this.toast?.show('Perfil criado.', 'success', 2000);
            }
            this.eb.emit('profile:activeChanged', this.pm.getActive());
            this.renderList();
        });
    }
}
