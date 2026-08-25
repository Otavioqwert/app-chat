// UI.js - Interface do Chat (com suporte a status do agente)
import { MR } from './MR.js';

export default class UI {
    constructor(eb, sm, pm, cm, mm, cc) {
        this.eb = eb;
        this.sm = sm;
        this.pm = pm;
        this.cm = cm;
        this.mm = mm;
        this.cc = cc;
        this.md = new MR();

        this.el = {
            scroll: document.getElementById('scrollList'),
            history: document.getElementById('messageHistory'),
            input: document.getElementById('messageInput'),
            send: document.getElementById('sendButton'),
            status: document.getElementById('statusArea'),
            icon: document.getElementById('statusIcon'),
            text: document.getElementById('statusText'),
            timer: document.getElementById('statusTimer'),
            cancel: document.getElementById('cancelRequest'),
        };

        this.timer = null;
        this.bind();
        this.renderSessions();
        this.renderMessages();
    }

    bind() {
        // Envio de mensagem
        this.el.send.addEventListener('click', () => this.cc.send(this.el.input.value));
        this.el.input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.el.send.click();
        });
            this.el.cancel.addEventListener('click', () => this.cc.cancel());

            // Botão novo chat
            document.getElementById('chatPlusButton')?.addEventListener('click', () => {
                this.sm.create();
            });

            // Busca
            document.getElementById('searchInput')?.addEventListener('input', (e) =>
            this.renderSessions(e.target.value)
            );

            // Eventos de sessão
            this.eb.on('session:activeChanged', () => {
                this.renderSessions();
                this.renderMessages();
            });
            this.eb.on('session:created', () => this.renderSessions());
            this.eb.on('session:deleted', () => this.renderSessions());
            this.eb.on('session:renamed', () => this.renderSessions());
            this.eb.on('session:pinned', () => this.renderSessions());
            this.eb.on('session:moved', () => this.renderSessions());
            this.eb.on('session:messageAdded', () => this.renderMessages());

            // ===== EVENTOS DE PROCESSAMENTO (NORMAL E AGENTE) =====
            // Chat normal
            this.eb.on('chat:processing', () => {
                this.status('thinking', 'Processando...');
                this.timerStart();
                this.el.input.disabled = true;
                this.el.send.disabled = true;
            });

            this.eb.on('chat:progress', (d) =>
            this.status('thinking', `Etapa ${d.current}/${d.total}: ${d.prompt?.slice(0, 40) || ''}...`)
            );

            this.eb.on('chat:finished', () => {
                this.timerStop();
                this.status('success', 'Concluído');
                setTimeout(() => this.hideStatus(), 2000);
                this.el.input.disabled = false;
                this.el.send.disabled = false;
                this.el.input.value = '';
                this.el.input.focus();
            });

            this.eb.on('chat:canceled', () => {
                this.timerStop();
                this.status('canceled', 'Cancelado');
                this.el.input.disabled = false;
                this.el.send.disabled = false;
            });

            this.eb.on('chat:error', (d) => {
                this.timerStop();
                this.status('error', `Erro: ${d.error.message}`);
                this.el.input.disabled = false;
                this.el.send.disabled = false;
            });

            this.eb.on('chat:done', () => {
                this.el.input.disabled = false;
                this.el.send.disabled = false;
            });

            // ===== 🆕 EVENTOS DO AGENTE =====
            this.eb.on('agent:started', ({ message }) => {
                this.status('thinking', '🤖 Agente: processando...');
                this.timerStart();
                this.el.input.disabled = true;
                this.el.send.disabled = true;
            });

            this.eb.on('agent:step', ({ step, name, index, total }) => {
                const stepIcons = {
                    rag: '📚',
                    main: '🧠',
                    code: '💻'
                };
                const icon = stepIcons[step] || '⚙️';
                const progress = total ? ` (${index+1}/${total})` : '';
                this.status('thinking', `${icon} ${name}${progress}...`);
            });

            this.eb.on('agent:finished', (result) => {
                this.timerStop();
                this.status('success', '✅ Agente concluído');
                setTimeout(() => this.hideStatus(), 2000);
                this.el.input.disabled = false;
                this.el.send.disabled = false;
                this.el.input.value = '';
                this.el.input.focus();
            });

            this.eb.on('agent:error', ({ error, fallback }) => {
                this.timerStop();
                this.status('error', `❌ Erro no agente: ${fallback?.message || error.message}`);
                this.el.input.disabled = false;
                this.el.send.disabled = false;
            });

            this.eb.on('agent:fallback', ({ message }) => {
                this.status('thinking', `⚠️ ${message}`);
            });

            this.eb.on('agent:contextReset', () => {
                this.status('success', '🔄 Contexto resetado');
                setTimeout(() => this.hideStatus(), 1500);
            });

            this.eb.on('agent:alreadyProcessing', () => {
                this.status('warning', '⏳ Já estou processando...');
                setTimeout(() => {
                    if (this.el.status.style.display !== 'none') {
                        // Mantém o status anterior
                    }
                }, 1000);
            });
    }

    renderSessions(filter) {
        const list = filter ? this.sm.search(filter) : this.sm.get();
        const active = this.sm.getActive();

        this.el.scroll.innerHTML = list
        .map(
            (s) => `
            <div class="chat-history-item${active?.ID === s.ID ? ' active' : ''}${
                s.fixado ? ' fixado' : ''
            }" data-id="${s.ID}">
            <span class="session-name">${s.nome}</span>
            <div class="session-actions">
            <button class="session-btn pin-btn" data-id="${s.ID}">${
                s.fixado ? '📌' : '📍'
            }</button>
            <button class="session-btn move-up-btn" data-id="${s.ID}">⬆</button>
            <button class="session-btn move-down-btn" data-id="${s.ID}">⬇</button>
            <button class="session-btn rename-btn" data-id="${s.ID}">✏️</button>
            <button class="session-btn delete-btn" data-id="${s.ID}">✕</button>
            </div>
            </div>
            `
        )
        .join('');

        this.el.scroll.querySelectorAll('.chat-history-item').forEach((el) => {
            el.addEventListener('click', () => this.sm.setActive(parseInt(el.dataset.id)));
        });

        this.el.scroll.querySelectorAll('.session-btn').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = parseInt(btn.dataset.id);

                if (btn.classList.contains('pin-btn')) {
                    this.sm.togglePin(id);
                } else if (btn.classList.contains('move-up-btn')) {
                    this.sm.move(id, 'up');
                } else if (btn.classList.contains('move-down-btn')) {
                    this.sm.move(id, 'down');
                } else if (btn.classList.contains('rename-btn')) {
                    const name = prompt('Novo nome:', this.sm.get().find((s) => s.ID === id)?.nome || '');
                    if (name) this.sm.rename(id, name);
                } else if (btn.classList.contains('delete-btn')) {
                    if (confirm('Excluir?')) this.sm.delete(id);
                }
            });
        });
    }

    renderMessages() {
        const s = this.sm.getActive();
        if (!s) return;

        this.el.history.innerHTML = '';
        const max = Math.max(s.mensagensInput.length, s.mensagensOutput.length);

        for (let i = 0; i < max; i++) {
            if (i < s.mensagensInput.length) {
                this.el.history.appendChild(this.md.createElement(s.mensagensInput[i], 'input'));
            }
            if (i < s.mensagensOutput.length) {
                this.el.history.appendChild(this.md.createElement(s.mensagensOutput[i], 'output'));
            }
        }

        this.el.history.scrollTop = this.el.history.scrollHeight;
    }

    status(state, msg) {
        this.el.status.style.display = 'flex';
        this.el.text.textContent = msg || '';
        this.el.icon.textContent =
        state === 'thinking'
        ? '⏳'
        : state === 'success'
        ? '✅'
        : state === 'error'
        ? '❌'
        : state === 'timeout'
        ? '⏰'
        : state === 'warning'
        ? '⚠️'
        : '🚫';
        this.el.cancel.style.display = state === 'thinking' ? 'inline-block' : 'none';
        this.el.cancel.disabled = false;
    }

    hideStatus() {
        this.el.status.style.display = 'none';
        this.el.timer.textContent = '00:00:00';
    }

    timerStart() {
        this.timerStop();
        const start = Date.now();
        this.timer = setInterval(() => {
            const e = Math.floor((Date.now() - start) / 1000);
            const h = String(Math.floor(e / 3600)).padStart(2, '0');
            const m = String(Math.floor((e % 3600) / 60)).padStart(2, '0');
            const s = String(e % 60).padStart(2, '0');
            this.el.timer.textContent = `${h}:${m}:${s}`;
        }, 1000);
    }

    timerStop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }
}
