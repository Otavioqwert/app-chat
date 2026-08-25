// js/agent/FileSystemUI.js - 🖥️ Interface do File System (sem CSS inline)

export default class FileSystemUI {
    constructor(eb, fileSystem) {
        this.eb = eb;
        this.fs = fileSystem;
        this.container = null;
        this.commandHistory = [];
        this.historyIndex = -1;
        this._createUI();
        this._bindEvents();
        this._renderPrompt();
        this._appendOutput('📁 File System iniciado. Digite $help para ajuda.', 'info');
    }

    _createUI() {
        this.container = document.createElement('div');
        this.container.id = 'fileSystemUI';
        document.body.appendChild(this.container);
        this._render();
    }

    _render() {
        this.container.innerHTML = `
        <div class="fs-header">
        <span class="fs-title">📁 FILE SYSTEM</span>
        <span class="fs-path">${this.fs.getPath().workstation || 'No workstation'} | ${this.fs.getPath().path}</span>
        <button class="fs-close" id="closeFS">✕</button>
        </div>
        <div class="fs-output" id="fsOutput"></div>
        <div class="fs-input-container">
        <span class="fs-prompt">$</span>
        <input class="fs-input" id="fsInput" type="text" placeholder="Digite um comando... ($help para ajuda)" />
        </div>
        `;
        this.output = document.getElementById('fsOutput');
        this.input = document.getElementById('fsInput');
    }

    toggle() {
        const visible = this.container.style.display !== 'flex';
        this.container.style.display = visible ? 'flex' : 'none';
        if (visible) {
            this.input.focus();
            this._renderPrompt();
            this.eb.emit('fsui:shown');
        } else {
            this.eb.emit('fsui:hidden');
        }
    }

    isVisible() {
        return this.container.style.display === 'flex';
    }

    _bindEvents() {
        const closeBtn = document.getElementById('closeFS');
        closeBtn?.addEventListener('click', () => this.toggle());

        this.input?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this._executeCommand(this.input.value);
                this.input.value = '';
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                this._historyUp();
            }
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                this._historyDown();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isVisible()) {
                this.toggle();
            }
        });
    }

    _historyUp() {
        if (this.historyIndex < this.commandHistory.length - 1) {
            this.historyIndex++;
            this.input.value = this.commandHistory[this.commandHistory.length - 1 - this.historyIndex];
        }
    }

    _historyDown() {
        if (this.historyIndex > 0) {
            this.historyIndex--;
            this.input.value = this.commandHistory[this.commandHistory.length - 1 - this.historyIndex];
        } else if (this.historyIndex === 0) {
            this.historyIndex = -1;
            this.input.value = '';
        }
    }

    async _executeCommand(cmd) {
        if (!cmd.trim()) return;

        this.commandHistory.push(cmd);
        this.historyIndex = -1;

        this._appendOutput(`$ ${cmd}`, 'prompt');

        try {
            const parts = cmd.trim().split(/\s+/);
            const command = parts[0].toLowerCase();
            const args = parts.slice(1);

            let result;

            switch (command) {
                case '$help': result = this._help(); break;
                case '$createfile': result = await this.fs.createFile(args[0], args.slice(1).join(' ')); break;
                case '$createfolder': result = await this.fs.createFolder(args[0]); break;
                case '$createworkstation': result = this.fs.createWorkstationCommand(args[0]); break;
                case '$listworkstations': result = this.fs.listWorkstationsCommand(); break;
                case '$switch': result = this.fs.switchWorkstationCommand(args[0]); break;
                case '$list': case '$ls': result = await this.fs.list(args[0]); break;
                case '$view': case '$cat': result = await this.fs.view(args[0]); break;
                case '$search': result = await this.fs.searchCommand(args.join(' ')); break;
                case '$cd': this.fs.currentPath = this.fs._resolvePath(args[0] || '~'); result = { path: this.fs.currentPath }; break;
                case '$pwd': result = this.fs.getPath(); break;
                case '$state': result = this.fs.getState(); break;
                case '$clear': this.output.innerHTML = ''; return;
                default: result = { error: `Comando desconhecido: ${command}` };
            }

            this._renderResult(result, command);

        } catch (error) {
            this._appendOutput(`❌ Erro: ${error.message}`, 'error');
        }

        this._renderPrompt();
        this.input.focus();
    }

    _renderResult(result, command) {
        if (!result) return;

        if (result.error) {
            this._appendOutput(`❌ ${result.error}`, 'error');
            return;
        }

        switch (command) {
            case '$list': case '$ls': this._renderList(result); break;
            case '$view': case '$cat': this._renderView(result); break;
            case '$search': this._renderSearch(result); break;
            case '$createfile': this._appendOutput(`✅ Arquivo criado: ${result.path}`, 'success'); break;
            case '$createfolder': this._appendOutput(`✅ Pasta criada: ${result.path}`, 'success'); break;
            case '$createworkstation': this._appendOutput(`✅ Workstation criada: ${result.name} (${result.id})`, 'success'); break;
            case '$listworkstations': this._renderWorkstations(result); break;
            case '$switch': this._appendOutput(`✅ Switched to: ${result.name} (${result.id})`, 'success'); break;
            case '$cd': this._appendOutput(`📁 ${result.path}`, 'info'); break;
            case '$pwd': this._appendOutput(`📁 ${result.workstation}: ${result.path}`, 'info'); break;
            case '$state': this._renderState(result); break;
            default: this._appendOutput(JSON.stringify(result, null, 2), 'dim');
        }
    }

    _renderList(result) {
        if (result.error) {
            this._appendOutput(`❌ ${result.error}`, 'error');
            return;
        }

        this._appendOutput(`📁 ${result.path} (${result.count} itens)`, 'info');

        if (result.items?.length > 0) {
            for (const item of result.items) {
                const icon = item.isFolder ? '📁' : '📄';
                const color = item.isFolder ? 'info' : 'output';
                const size = item.size ? ` (${item.size} bytes)` : '';
                this._appendOutput(`  ${icon} ${item.name}${size}`, color);
            }
        } else {
            this._appendOutput('  (vazio)', 'dim');
        }
    }

    _renderView(result) {
        if (result.error) {
            this._appendOutput(`❌ ${result.error}`, 'error');
            return;
        }

        const file = result.file;
        this._appendOutput(`📄 ${file.name} (${file.size} bytes, ${file.wordCount} palavras)`, 'info');
        this._appendOutput('─'.repeat(50), 'dim');

        if (file.content) {
            const lines = file.content.split('\n');
            const maxLines = 50;
            for (let i = 0; i < Math.min(lines.length, maxLines); i++) {
                const lineNum = String(i + 1).padStart(4, ' ');
                this._appendOutput(`${lineNum}  ${lines[i]}`, 'output');
            }
            if (lines.length > maxLines) {
                this._appendOutput(`... (${lines.length - maxLines} mais linhas)`, 'dim');
            }
        }

        this._appendOutput('─'.repeat(50), 'dim');
        this._appendOutput(`📊 Palavras: ${file.wordCount} | Linhas: ${file.lineCount}`, 'info');
    }

    _renderSearch(result) {
        if (result.error) {
            this._appendOutput(`❌ ${result.error}`, 'error');
            return;
        }

        this._appendOutput(`🔍 "${result.query}" - ${result.count} resultados`, 'info');

        if (result.results?.length > 0) {
            for (const r of result.results) {
                const similarity = r.similarity ? ` (${(r.similarity * 100).toFixed(1)}%)` : '';
                const relevance = r.relevance ? ` (${r.relevance} ocorrências)` : '';
                this._appendOutput(`  📄 ${r.file.name}${similarity}${relevance}`, 'success');
                this._appendOutput(`     ${r.path}`, 'dim');
            }
        } else {
            this._appendOutput('  Nenhum resultado encontrado', 'dim');
        }
    }

    _renderWorkstations(result) {
        this._appendOutput(`📊 Workstations: ${result.total}`, 'info');

        for (const ws of result.workstations) {
            const isCurrent = ws.id === result.current;
            const marker = isCurrent ? '▶ ' : '  ';
            const color = isCurrent ? 'success' : 'output';
            this._appendOutput(`${marker} ${ws.name} (${ws.files} arquivos)`, color);
        }
    }

    _renderState(result) {
        this._appendOutput('📊 ESTADO DO SISTEMA', 'info');
        this._appendOutput('─'.repeat(40), 'dim');
        this._appendOutput(`Workstations: ${result.workstations}`, 'output');
        this._appendOutput(`Current: ${result.currentWorkstationName} (${result.currentWorkstation})`, 'output');
        this._appendOutput(`Path: ${result.currentPath}`, 'output');
        this._appendOutput(`Cache: ${result.cacheSize} itens`, 'output');
        this._appendOutput(`Bag of Words: ${result.bagOfWordsSize} palavras`, 'output');
    }

    _help() {
        this._appendOutput(`
        COMANDOS DISPONÍVEIS:

        📁 WORKSTATIONS:
        $createworkstation [nome]   - Cria uma nova workstation
        $listworkstations           - Lista todas as workstations
        $switch [id]                - Muda para uma workstation

        📂 ARQUIVOS E PASTAS:
        $createfile [caminho] [conteúdo] - Cria um arquivo
        $createfolder [caminho]          - Cria uma pasta
        $list [caminho]                  - Lista conteúdo
        $view [caminho]                  - Visualiza arquivo
        $cd [caminho]                    - Navega para pasta
        $pwd                            - Mostra caminho atual

        🔍 BUSCA:
        $search [termo]             - Busca por relevância

        📊 SISTEMA:
        $state                      - Mostra estado do sistema
        $clear                      - Limpa o terminal
        $help                       - Mostra esta ajuda

        EXEMPLOS:
        $createfile ~/teste.txt "Hello World"
        $createfolder ~/projetos
        $list ~/
        $view ~/teste.txt
        $search "código"
        $createworkstation meu_projeto
        `, 'info');
    }

    _appendOutput(text, color = 'output') {
        const line = document.createElement('div');
        line.textContent = text;
        line.className = `fs-line ${color}`;
        this.output.appendChild(line);
        this.output.scrollTop = this.output.scrollHeight;
    }

    _renderPrompt() {
        const ws = this.fs._getCurrentWorkstation();
        const wsName = ws ? ws.name : 'none';
        const path = this.fs.currentPath;
        const promptEl = document.querySelector('.fs-prompt');
        if (promptEl) {
            promptEl.textContent = `[${wsName}] ${path}$`;
        }
    }
}
