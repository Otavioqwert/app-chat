// tools/fileexplorer.js
import { Plugin } from '../core/plugin.js';

export const fileexplorerPlugin = new Plugin({
    name: 'fileexplorer',
    deps: ['filesystem', 'config-toolcall'],

    async init(p) {
        p._container = null;
        p._visible = false;

        // 🔥 CRIA UI DIRETAMENTE NO INIT
        const container = document.createElement('div');
        container.id = 'fileExplorer';
        container.className = 'tool-panel';
        document.body.appendChild(container);
        p._container = container;

        p._render();
        p._bindUIEvents();
        p._bindAppEvents();

        p.log('fileexplorer inicializado');
    },

    toggle(show) {
        this._visible = show !== undefined ? show : !this._visible;
        this._container.classList.toggle('open', this._visible);
        this.emit('toggled', { visible: this._visible });
        if (this._visible) {
            const fs = this.app.get('filesystem');
            if (fs) {
                const cwd = fs.getCwd();
                const pathInput = this._container.querySelector('#fsPath');
                if (pathInput) pathInput.value = cwd;
                fs.list(cwd).then(() => this._render());
            }
        }
    },

    _render() {
        const fs = this.app.get('filesystem');
        const cwd = fs ? fs.getCwd() : '/';
        const files = fs ? fs.getFiles() : [];

        this._container.innerHTML = `
        <div class="tool-header">
        <h3>📁 Explorador</h3>
        <button class="close-btn" id="closeExplorer">×</button>
        </div>
        <div class="tool-bar">
        <input type="text" id="fsPath" value="${cwd}" />
        <button class="primary" id="fsGoBtn">ir</button>
        <button class="secondary" id="fsUpBtn">⬆</button>
        <button class="secondary" id="fsRefreshBtn">🔄</button>
        </div>
        <div class="file-list">
        ${files.length === 0 ? '<div class="empty-message">📭 Nenhum arquivo</div>' :
            files.map(f => `
            <div class="file-item" data-path="${f.path || f.name}" data-isdir="${f.isDir}">
            <span class="${f.isDir ? 'folder-icon' : 'file-icon'}">${f.isDir ? '📁' : '📄'} ${f.name}</span>
            <span class="file-size">${f.size || ''}</span>
            </div>
            `).join('')}
            </div>
            `;
            this._bindUIEvents();
    },

    _bindUIEvents() {
        const container = this._container;
        if (!container) return;

        const closeBtn = container.querySelector('#closeExplorer');
        if (closeBtn) closeBtn.onclick = () => this.toggle(false);

        const goBtn = container.querySelector('#fsGoBtn');
        const pathInput = container.querySelector('#fsPath');
        if (goBtn && pathInput) {
            goBtn.onclick = () => {
                const path = pathInput.value.trim();
                if (path) this._navigate(path);
            };
                pathInput.onkeypress = (e) => {
                    if (e.key === 'Enter') goBtn.click();
                };
        }

        const upBtn = container.querySelector('#fsUpBtn');
        if (upBtn) {
            upBtn.onclick = () => {
                const fs = this.app.get('filesystem');
                const cwd = fs.getCwd();
                const parent = cwd.split('/').slice(0, -1).join('/') || '/';
                this._navigate(parent);
            };
        }

        const refreshBtn = container.querySelector('#fsRefreshBtn');
        if (refreshBtn) {
            refreshBtn.onclick = () => {
                const fs = this.app.get('filesystem');
                const cwd = fs.getCwd();
                this._navigate(cwd);
            };
        }

        container.querySelectorAll('.file-item').forEach(el => {
            el.onclick = () => {
                const path = el.dataset.path;
                const isDir = el.dataset.isdir === 'true';
                if (isDir) this._navigate(path);
                else this._viewFile(path);
            };
        });
    },

    _bindAppEvents() {
        this.app.on('filesystem:listChanged', () => {
            if (this._visible) this._render();
        });
    },

    async _navigate(path) {
        const fs = this.app.get('filesystem');
        if (!fs) return;
        await fs.list(path);
        this._render();
        this.emit('navigated', { path });
    },

    async _viewFile(path) {
        const fs = this.app.get('filesystem');
        if (!fs) return;
        try {
            const data = await fs.read(path);
            const msg = `📄 **${path}**\n\n\`\`\`\n${data.content || '(vazio)'}\n\`\`\``;
            this.app.emit('chat:addMessage', { text: msg, type: 'output' });
        } catch (e) {
            this.app.emit('chat:addMessage', { text: `❌ Erro ao ler: ${e.message}`, type: 'output' });
        }
    }
});
