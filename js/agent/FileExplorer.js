// js/agent/FileExplorer.js - 📁 File Explorer (com classes SCSS)

export default class FileExplorer {
    constructor(eb, fileSystem) {
        this.eb = eb;
        this.fs = fileSystem;
        this.container = null;
        this.currentPath = '';
        this.files = [];
        this._createUI();
    }

    _createUI() {
        this.container = document.createElement('div');
        this.container.id = 'fileExplorer';
        document.body.appendChild(this.container);
        this._render();
    }

    toggle() {
        const visible = this.container.style.display !== 'block';
        this.container.style.display = visible ? 'block' : 'none';
        if (visible) {
            this.currentPath = '/home';
            this._loadFiles('/home');
        }
        this.eb.emit('fileExplorer:toggled', { visible });
    }

    show() {
        this.container.style.display = 'block';
        this.currentPath = '/home';
        this._loadFiles('/home');
        this.eb.emit('fileExplorer:shown');
    }

    hide() {
        this.container.style.display = 'none';
        this.eb.emit('fileExplorer:hidden');
    }

    isVisible() {
        return this.container.style.display === 'block';
    }

    _render() {
        if (!this.container) return;

        const pathDisplay = this.currentPath || 'Nenhum';

        this.container.innerHTML = `
        <div class="explorer-header">
        <h3>📁 Explorador de Pastas</h3>
        <button class="close-btn" id="closeExplorer">×</button>
        </div>

        <div class="path-input-container">
        <div class="path-input-group">
        <input type="text" id="folderPath"
        placeholder="Digite o caminho da pasta (ex: /home/usuario/Documentos)"
        value="${this.currentPath}" />
        <button class="load-btn" id="loadFolderBtn">📂 Carregar</button>
        </div>
        <div class="path-display">📍 ${pathDisplay}</div>
        </div>

        <div class="quick-buttons">
        <button id="homeBtn">🏠 Home</button>
        <button id="docsBtn">📄 Documentos</button>
        <button id="downloadsBtn">⬇️ Downloads</button>
        <button id="projectBtn">📁 Projeto</button>
        <button id="refreshBtn">🔄</button>
        <button id="goUpBtn">⬆ Subir</button>
        </div>

        <div class="file-list-container">
        <div class="file-list-header">${this.files.length > 0 ? `${this.files.length} itens` : 'Carregando...'}</div>
        ${this._renderFiles()}
        </div>

        <div class="attach-container">
        <button class="attach-btn" id="attachRagBtn">📎 ANEXAR PASTA PARA RAG</button>
        <div class="status" id="ragStatus"></div>
        <div class="workstation-info">${this.fs ? `${Object.keys(this.fs.workstations || {}).length} workstations ativas` : ''}</div>
        </div>
        `;

        this._bindEvents();
    }

    _renderFiles() {
        if (!this.currentPath) {
            return '<div class="empty-message">🔍 Digite um caminho e clique em "Carregar"</div>';
        }

        if (this.files.length === 0) {
            return '<div class="empty-message">📭 Pasta vazia ou sem acesso</div>';
        }

        const displayFiles = this.files.slice(0, 200);

        return displayFiles.map(f => {
            const isDir = f.isDir;
            const icon = isDir ? '📁' : (f.icon || '📄');
            const iconClass = isDir ? 'folder-icon' : 'file-icon';
            const size = f.size || '';

            return `
            <div class="file-item" data-path="${f.path}" data-isdir="${isDir}">
            <span class="${iconClass}">${icon} ${f.name}</span>
            <span class="file-size">${size}</span>
            </div>
            `;
        }).join('');
    }

    _bindEvents() {
        // ===== FECHAR =====
        const closeBtn = this.container.querySelector('#closeExplorer');
        closeBtn?.addEventListener('click', () => this.hide());

        // ===== CARREGAR PASTA =====
        const loadBtn = this.container.querySelector('#loadFolderBtn');
        const pathInput = this.container.querySelector('#folderPath');

        const doLoad = () => {
            const path = pathInput.value.trim();
            if (path) {
                this.currentPath = path;
                this._loadFiles(path);
            }
        };

        loadBtn?.addEventListener('click', doLoad);
        pathInput?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') doLoad();
        });

            // ===== BOTÕES RÁPIDOS =====
            const homeBtn = this.container.querySelector('#homeBtn');
            homeBtn?.addEventListener('click', () => {
                pathInput.value = '/home';
                doLoad();
            });

            const docsBtn = this.container.querySelector('#docsBtn');
            docsBtn?.addEventListener('click', () => {
                pathInput.value = '/home/Documentos';
                doLoad();
            });

            const downloadsBtn = this.container.querySelector('#downloadsBtn');
            downloadsBtn?.addEventListener('click', () => {
                pathInput.value = '/home/Downloads';
                doLoad();
            });

            const projectBtn = this.container.querySelector('#projectBtn');
            projectBtn?.addEventListener('click', () => {
                const projectPath = window.location.pathname.split('/').slice(0, -1).join('/') || '.';
                pathInput.value = projectPath;
                doLoad();
            });

            const refreshBtn = this.container.querySelector('#refreshBtn');
            refreshBtn?.addEventListener('click', () => {
                if (this.currentPath) {
                    this._loadFiles(this.currentPath);
                }
            });

            // ===== BOTÃO SUBIR =====
            const goUpBtn = this.container.querySelector('#goUpBtn');
            goUpBtn?.addEventListener('click', () => {
                if (this.currentPath) {
                    const parent = this.currentPath.split('/').slice(0, -1).join('/') || '/';
                    this.currentPath = parent;
                    pathInput.value = parent;
                    this._loadFiles(parent);
                }
            });

            // ===== 📎 ANEXAR PARA RAG =====
            const attachBtn = this.container.querySelector('#attachRagBtn');
            const statusEl = this.container.querySelector('#ragStatus');

            attachBtn?.addEventListener('click', async () => {
                if (!this.currentPath) {
                    statusEl.textContent = '⚠️ Nenhuma pasta selecionada!';
                    statusEl.className = 'status error';
                    return;
                }

                statusEl.textContent = '⏳ Carregando arquivos (pode levar alguns segundos)...';
                statusEl.className = 'status loading';
                attachBtn.disabled = true;

                try {
                    if (!this.fs || typeof this.fs.attachFolder !== 'function') {
                        throw new Error('FileSystem não tem método attachFolder');
                    }

                    const result = await this.fs.attachFolder(this.currentPath);
                    const count = result?.length || 0;

                    statusEl.textContent = `✅ ${count} arquivos anexados ao RAG!`;
                    statusEl.className = 'status success';

                    this.eb.emit('agent:folderAttached', {
                        path: this.currentPath,
                        count: count
                    });

                    attachBtn.textContent = '✅ ANEXADO!';
                    attachBtn.classList.add('attached');

                    setTimeout(() => {
                        attachBtn.textContent = '📎 ANEXAR PASTA PARA RAG';
                        attachBtn.classList.remove('attached');
                        statusEl.textContent = '';
                        statusEl.className = 'status';
                    }, 3000);

                } catch (error) {
                    statusEl.textContent = `❌ Erro: ${error.message}`;
                    statusEl.className = 'status error';
                    console.error('[FileExplorer] Erro ao anexar:', error);
                } finally {
                    attachBtn.disabled = false;
                }
            });

            // ===== CLIQUE EM ARQUIVO/PASTA =====
            this.container.querySelectorAll('.file-item').forEach(el => {
                el.addEventListener('click', () => {
                    const path = el.dataset.path;
                    const isDir = el.dataset.isdir === 'true';

                    if (isDir) {
                        this.currentPath = path;
                        const pathInput = document.getElementById('folderPath');
                        if (pathInput) pathInput.value = path;
                        this._loadFiles(path);
                    } else {
                        this._viewFile(path);
                    }
                });
            });
    }

    async _loadFiles(path) {
        try {
            const response = await fetch('/api/files/list', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path })
            });
            const data = await response.json();

            if (data.error) {
                this.files = [];
                this._render();
                const statusEl = this.container.querySelector('#ragStatus');
                if (statusEl) {
                    statusEl.textContent = `❌ ${data.error}`;
                    statusEl.className = 'status error';
                }
                return;
            }

            this.files = data.files || [];
            this._render();
            this.eb.emit('fileExplorer:loaded', { path, files: this.files });

            const statusEl = this.container.querySelector('#ragStatus');
            if (statusEl) {
                statusEl.textContent = `📂 ${this.files.length} itens carregados`;
                statusEl.className = 'status';
            }

        } catch (error) {
            console.error('[FileExplorer] Erro ao carregar:', error);
            this.files = [];
            this._render();
            const statusEl = this.container.querySelector('#ragStatus');
            if (statusEl) {
                statusEl.textContent = `❌ Erro: ${error.message}`;
                statusEl.className = 'status error';
            }
        }
    }

    async _viewFile(path) {
        try {
            const response = await fetch('/api/files/read', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path })
            });
            const data = await response.json();

            if (data.error) {
                this.eb.emit('chat:addMessage', {
                    text: `❌ ${data.error}`,
                    type: 'output'
                });
                return;
            }

            const msg = `📄 **${data.name}**\n\n\`\`\`\n${data.content || '(vazio)'}\n\`\`\``;
            this.eb.emit('chat:addMessage', { text: msg, type: 'output' });

        } catch (error) {
            this.eb.emit('chat:addMessage', {
                text: `❌ Erro ao ler arquivo: ${error.message}`,
                type: 'output'
            });
        }
    }

    refresh() {
        if (this.currentPath) {
            this._loadFiles(this.currentPath);
        }
    }

    getFiles() { return this.files; }
    getCurrentPath() { return this.currentPath; }
}
