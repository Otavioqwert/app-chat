// agent-setup.js - Configuração do Agente + File System + UI adicional

import { Agent, FileExplorer, AgentConfig } from './agent/index.js';
import FileSystem from './agent/FileSystem.js';
import FileSystemUI from './agent/FileSystemUI.js';

export function setupAgent(eb, cm, sm, mm, sc, cc, ui, pm, to) {
    console.log('🤖 Inicializando Agente...');

    // ===== FILE SYSTEM =====
    const sessionId = Date.now();
    const fileSystem = new FileSystem(eb, sessionId);

    // ===== AI AGENT =====
    const agent = new Agent(eb, cm, mm, sc, fileSystem);
    const fileExplorer = new FileExplorer(eb, fileSystem);
    const agentConfig = new AgentConfig(eb, agent);
    const fileSystemUI = new FileSystemUI(eb, fileSystem);

    // ===== UI DO AGENTE =====
    function createAgentUI() {
        const container = document.createElement('div');
        container.id = 'agentUI';
        container.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        z-index: 100;
        `;

        const agentBtn = document.createElement('button');
        agentBtn.id = 'agentToggle';
        agentBtn.className = 'agent-btn inactive';
        agentBtn.textContent = '🤖 OFF';
        container.appendChild(agentBtn);

        const filesBtn = document.createElement('button');
        filesBtn.id = 'filesToggle';
        filesBtn.className = 'files-btn';
        filesBtn.textContent = '📁 Arquivos';
        container.appendChild(filesBtn);

        const resetBtn = document.createElement('button');
        resetBtn.id = 'resetContextBtn';
        resetBtn.className = 'reset-btn';
        resetBtn.textContent = '🔄 Reset';
        container.appendChild(resetBtn);

        document.body.appendChild(container);

        // Eventos
        agentBtn.addEventListener('click', () => {
            const mode = agent.toggleMode();
            agentBtn.textContent = mode ? '🤖 ON' : '🤖 OFF';
            agentBtn.className = mode ? 'agent-btn active' : 'agent-btn inactive';
            showToast(mode ? '🤖 Modo Agente ATIVADO' : '🤖 Modo Agente DESATIVADO', mode);
        });

        filesBtn.addEventListener('click', () => {
            fileExplorer.toggle();
            filesBtn.classList.toggle('active', fileExplorer.isVisible());
        });

        resetBtn.addEventListener('click', () => {
            if (confirm('Resetar contexto do agente?')) {
                agent.resetContext();
                showToast('🔄 Contexto resetado!', null);
                resetBtn.classList.add('success');
                resetBtn.textContent = '✅ Reset';
                setTimeout(() => {
                    resetBtn.classList.remove('success');
                    resetBtn.textContent = '🔄 Reset';
                }, 2000);
            }
        });

        // Eventos do Agente
        eb.on('agent:modeChanged', ({ mode }) => {
            agentBtn.textContent = mode ? '🤖 ON' : '🤖 OFF';
            agentBtn.className = mode ? 'agent-btn active' : 'agent-btn inactive';
        });

        eb.on('agent:folderAttached', ({ path, count }) => {
            filesBtn.textContent = `📁 ${count} arquivos`;
            filesBtn.style.color = '#4caf50';
            setTimeout(() => {
                filesBtn.textContent = '📁 Arquivos';
                filesBtn.style.color = '#aaa';
            }, 3000);
        });

        eb.on('agent:step', ({ step, name }) => {
            showToast(`🔄 ${name}...`, null, true);
        });

        eb.on('agent:finished', () => {
            document.querySelectorAll('.agent-toast').forEach(t => t.remove());
        });

        eb.on('agent:error', ({ error, fallback }) => {
            showToast(`❌ ${fallback?.message || error.message}`, false);
        });

        eb.on('agent:fallback', ({ message }) => {
            const sess = sm.getActive();
            if (!sess) return;
            sm.addMsg(sess.ID, `⚠️ ${message}`, 'output');
        });

        eb.on('agent:contextReset', () => {
            showToast('🔄 Contexto resetado com sucesso!', null);
        });

        eb.on('agent:alreadyProcessing', () => {
            showToast('⏳ Já estou processando uma requisição...', null);
        });
    }

    function showToast(message, isSuccess = null, isProgress = false) {
        const toast = document.createElement('div');
        toast.textContent = message;
        toast.className = `agent-toast ${isSuccess === true ? 'success' : isSuccess === false ? 'error' : 'info'}`;
        document.body.appendChild(toast);
        if (!isProgress) {
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transition = 'opacity 0.3s';
                setTimeout(() => toast.remove(), 300);
            }, 3000);
        }
    }

    // ===== BOTÃO DO FILE SYSTEM =====
    function createFSButton() {
        const fsBtn = document.createElement('button');
        fsBtn.id = 'fsToggle';
        fsBtn.className = 'floating-btn';
        fsBtn.textContent = '📁 FS';
        document.body.appendChild(fsBtn);

        fsBtn.addEventListener('click', () => {
            fileSystemUI.toggle();
            fsBtn.classList.toggle('active', fileSystemUI.isVisible());
        });

        return fsBtn;
    }

    // ===== BOTÃO DE LOGS =====
    function createLogsButton() {
        const logsBtn = document.createElement('button');
        logsBtn.id = 'logsToggle';
        logsBtn.className = 'floating-btn';
        logsBtn.textContent = '📊';
        document.body.appendChild(logsBtn);

        logsBtn.addEventListener('click', () => {
            const sess = sm.getActive();
            if (!sess) return;
            const report = agent.getLogs();
            const promptHistory = agent.getPromptHistory();
            const msg = `📊 RELATÓRIO DE LOGS\n${'═'.repeat(40)}\n\n📈 Estatísticas:\n  Total: ${report.total}\n  Concluídos: ${report.completed}\n  Erros: ${report.errors}\n  Pendentes: ${report.pending}\n  ⏱️ Duração média: ${report.avgDuration}ms\n  🔄 Fallbacks: ${report.fallbackUsed}\n\n📋 Últimas ações:\n${promptHistory.slice(-5).map((h, i) => `  ${i+1}. ${h.action || h.type || 'Ação'} - ${h.context?.substring(0, 40) || 'N/A'}...`).join('\n')}`;
            sm.addMsg(sess.ID, msg, 'output');
            logsBtn.classList.add('active');
            setTimeout(() => logsBtn.classList.remove('active'), 1000);
        });

        return logsBtn;
    }

    // ===== 🔥 CC.SEND CORRIGIDO COM AGENTE =====
    const originalSend = cc.send.bind(cc);
    cc.send = async (msg) => {
        if (!msg.trim()) return;
        const sess = sm.getActive();
        if (!sess) {
            console.error('[CC] Nenhuma sessão ativa');
            return;
        }

        sm.addMsg(sess.ID, msg, 'input');
        console.log('[CC] Mensagem enviada:', msg);

        if (!agent.getMode()) {
            console.log('[CC] Modo normal (agente desativado)');
            originalSend(msg);
            return;
        }

        const trimmed = msg.trim();

        // Comandos especiais
        if (trimmed === '$C' || trimmed === '$continue') {
            sm.addMsg(sess.ID, '⏳ Continuando contexto...', 'output');
            try {
                const result = await agent.continueContext();
                if (result) {
                    sm.addMsg(sess.ID, `🔄 Continuando: ${result.substring(0, 100)}${result.length > 100 ? '...' : ''}`, 'output');
                } else {
                    sm.addMsg(sess.ID, '❌ Não foi possível continuar. Máximo de tentativas atingido.', 'output');
                }
            } catch (error) {
                sm.addMsg(sess.ID, `❌ Erro ao continuar: ${error.message}`, 'output');
            }
            return;
        }

        if (trimmed === '$logs' || trimmed === '$log') {
            const report = agent.getLogs();
            const promptHistory = agent.getPromptHistory();
            const msgLog = `📊 RELATÓRIO DE LOGS\n${'═'.repeat(40)}\n\n📈 Estatísticas:\n  Total: ${report.total}\n  Concluídos: ${report.completed}\n  Erros: ${report.errors}\n  Pendentes: ${report.pending}\n  ⏱️ Duração média: ${report.avgDuration}ms\n  🔄 Fallbacks: ${report.fallbackUsed}\n\n📋 Últimas ações:\n${promptHistory.slice(-5).map((h, i) => `  ${i+1}. ${h.action || h.type || 'Ação'} - ${h.context?.substring(0, 40) || 'N/A'}...`).join('\n')}`;
            sm.addMsg(sess.ID, msgLog, 'output');
            return;
        }

        if (trimmed === '$reset') {
            agent.resetContext();
            sm.addMsg(sess.ID, '🔄 Contexto resetado com sucesso!', 'output');
            return;
        }

        if (trimmed === '$status' || trimmed === '$state') {
            const progress = agent.getProgress();
            const mode = agent.getMode() ? 'ON' : 'OFF';
            const params = agent.getParams();
            const msgStatus = `🤖 STATUS DO AGENTE\n${'═'.repeat(40)}\n\nModo: ${mode}\nProcessando: ${progress.isRunning ? '✅ Sim' : '❌ Não'}\nPipeline: ${progress.current}/${progress.total}\nProgresso: ${progress.percentage?.toFixed(1)}%\n\n📋 Parâmetros:\n  RAG: temp=${params.rag.temperature}, tokens=${params.rag.max_tokens}\n  Main: temp=${params.main.temperature}, tokens=${params.main.max_tokens}\n  Code: temp=${params.code.temperature}, tokens=${params.code.max_tokens}`;
            sm.addMsg(sess.ID, msgStatus, 'output');
            return;
        }

        // Processamento normal do agente
        try {
            console.log('[AGENT] Enviando mensagem para processamento:', msg);
            const result = await agent.process(msg, sm.history(sess.ID));
            console.log('[AGENT] Resultado recebido:', result);

            if (!result) {
                sm.addMsg(sess.ID, '⚠️ O agente não retornou resultado.', 'output');
                return;
            }

            if (result.response && result.response !== 'Sem resposta') {
                sm.addMsg(sess.ID, result.response, 'output');
            }

            if (result.code) {
                let codeContent = '';
                if (typeof result.code === 'string') {
                    codeContent = result.code;
                } else if (result.code.code) {
                    codeContent = result.code.code;
                } else if (result.code.raw) {
                    codeContent = result.code.raw;
                } else if (Array.isArray(result.code.files) && result.code.files.length > 0) {
                    codeContent = result.code.files.map(f => f.code || f.content || '').join('\n\n');
                } else if (typeof result.code === 'object') {
                    codeContent = JSON.stringify(result.code, null, 2);
                } else {
                    codeContent = String(result.code);
                }

                if (codeContent && codeContent.length > 0) {
                    sm.addMsg(sess.ID, `📄 Código gerado:\n\`\`\`\n${codeContent}\n\`\`\``, 'output');
                }
            }

            if (result.files && result.files.length > 0) {
                const fileList = result.files.map(f => `📄 ${f.name}`).join('\n');
                sm.addMsg(sess.ID, `📁 Arquivos gerados:\n${fileList}`, 'output');
            }

            if ((!result.response || result.response === 'Sem resposta') && !result.code) {
                sm.addMsg(sess.ID, '⚠️ O agente não retornou resposta nem código. Tente novamente.', 'output');
            }

        } catch (error) {
            console.error('[AGENT] Erro:', error);
            sm.addMsg(sess.ID, `❌ Erro: ${error.message}`, 'output');
        }
    };

    // ===== EVENTO PARA ADICIONAR MENSAGEM =====
    eb.on('chat:addMessage', ({ text, type }) => {
        const sess = sm.getActive();
        if (!sess) return;
        sm.addMsg(sess.ID, text, type || 'output');
    });

    // ===== INICIALIZA UI DO AGENTE =====
    createAgentUI();
    createFSButton();
    createLogsButton();

    // ===== CSS ADICIONAL =====
    const style = document.createElement('style');
    style.textContent = `
    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
    }
    #fileSystemUI::-webkit-scrollbar { width: 6px; }
    #fileSystemUI::-webkit-scrollbar-track { background: #0a0a0a; }
    #fileSystemUI::-webkit-scrollbar-thumb { background: #333; border-radius: 3px; }
    #fileSystemUI::-webkit-scrollbar-thumb:hover { background: #444; }
    #fileExplorer::-webkit-scrollbar { width: 4px; }
    #fileExplorer::-webkit-scrollbar-track { background: #1a1a1a; }
    #fileExplorer::-webkit-scrollbar-thumb { background: #333; border-radius: 2px; }
    .agent-toast { box-shadow: 0 4px 20px rgba(0,0,0,0.5); }
    #agentToggle.active { background: #1a3a1a; border-color: #4caf50; }
    `;
    document.head.appendChild(style);

    // ===== EXPOR AGENTE GLOBAL =====
    window.agent = agent;
    window.fileSystem = fileSystem;
    window.fileExplorer = fileExplorer;
    window.agentConfig = agentConfig;
    window.fileSystemUI = fileSystemUI;

    console.log('✅ Agente e File System inicializados!');
    console.log('🤖 Modo agente disponível via botão "🤖 OFF"');
}
