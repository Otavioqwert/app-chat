// js/debug-agent.js - 🐛 Script de depuração (versão corrigida)

window.debugAgent = function() {
    console.log('═══════════════════════════════════════════════');
    console.log('🐛 DEBUG DO AGENTE');
    console.log('═══════════════════════════════════════════════');

    // ===== 1. VERIFICAR SE O AGENTE EXISTE =====
    console.log('\n📌 1. Verificando existência do agente...');
    const agent = window.agent;
    const cm = window.cm;
    const sm = window.sm;
    const mm = window.mm;
    const cc = window.cc;

    if (!agent) {
        console.error('❌ AGENT não está definido!');
        console.log('   💡 Execute no console: window.agent = agent (se o main.js já tiver sido carregado)');
        console.log('   💡 Ou adicione "window.agent = agent;" no final do main.js');
        return;
    }
    console.log('✅ AGENT existe');

    // ===== 2. VERIFICAR MODO =====
    console.log('\n📌 2. Modo do agente...');
    const mode = agent.getMode ? agent.getMode() : 'desconhecido';
    console.log(`   Modo: ${mode ? '✅ ATIVO (ON)' : '❌ DESATIVADO (OFF)'}`);
    if (!mode) {
        console.warn('⚠️ Agente está DESATIVADO. Ative clicando no botão "🤖 OFF"');
    }

    // ===== 3. VERIFICAR MODELO =====
    console.log('\n📌 3. Modelo ativo...');
    try {
        const model = mm ? mm.getActive() : 'MM não disponível';
        console.log(`   Modelo: ${model || '❌ NENHUM'}`);
        if (!model) console.warn('⚠️ Nenhum modelo selecionado');
    } catch (e) {
        console.error('❌ Erro ao obter modelo:', e.message);
    }

    // ===== 4. VERIFICAR CHAVE API =====
    console.log('\n📌 4. Chave API...');
    try {
        const key = cm && cm.getKey ? cm.getKey() : null;
        console.log(`   Chave: ${key ? '✅ CONFIGURADA (' + key.substring(0, 10) + '...)' : '❌ NÃO CONFIGURADA'}`);
        if (!key) console.warn('⚠️ Configure a chave API no modal (⚙️)');
    } catch (e) {
        console.error('❌ Erro ao obter chave:', e.message);
    }

    // ===== 5. VERIFICAR SESSÃO ATIVA =====
    console.log('\n📌 5. Sessão ativa...');
    try {
        const sess = sm && sm.getActive ? sm.getActive() : null;
        console.log(`   Sessão: ${sess ? '✅ ' + sess.ID + ' (' + sess.nome + ')' : '❌ NENHUMA'}`);
        if (!sess) console.warn('⚠️ Crie uma nova sessão clicando em "+"');
    } catch (e) {
        console.error('❌ Erro ao obter sessão:', e.message);
    }

    // ===== 6. VERIFICAR LOGS =====
    console.log('\n📌 6. Últimos logs do ResponseLogger...');
    try {
        const logs = agent.getLogger ? agent.getLogger().getRecentLogs(5) : [];
        if (logs.length === 0) {
            console.log('   Nenhum log recente');
        } else {
            logs.forEach((log, i) => {
                const status = log.status || 'unknown';
                const emoji = status === 'completed' ? '✅' : status === 'error' ? '❌' : '⏳';
                console.log(`   ${i+1}. ${emoji} [${log.id}] ${log.type} - ${status} (${log.duration || 'em andamento'}ms)`);
            });
        }
    } catch (e) {
        console.error('❌ Erro ao obter logs:', e.message);
    }

    // ===== 7. TESTE MANUAL =====
    console.log('\n📌 7. Teste rápido...');
    const sess = sm && sm.getActive ? sm.getActive() : null;
    const modeOk = agent.getMode ? agent.getMode() : false;
    const modelOk = mm && mm.getActive ? !!mm.getActive() : false;
    const keyOk = cm && cm.getKey ? !!cm.getKey() : false;
    const sessOk = !!sess;

    if (modeOk && modelOk && keyOk && sessOk) {
        console.log('✅ Tudo OK! Execute: testAgent("sua mensagem")');
    } else {
        console.log('❌ Verificações falharam:');
        if (!modeOk) console.log('   - Agente desativado');
        if (!modelOk) console.log('   - Sem modelo');
        if (!keyOk) console.log('   - Sem chave API');
        if (!sessOk) console.log('   - Sem sessão');
    }

    console.log('\n═══════════════════════════════════════════════');
};

// ===== FUNÇÃO PARA TESTAR O AGENTE =====
window.testAgent = async function(msg = 'teste') {
    console.log('🧪 Testando agente com mensagem:', msg);
    try {
        const agent = window.agent;
        const sm = window.sm;
        const sess = sm ? sm.getActive() : null;
        if (!sess) {
            console.error('❌ Nenhuma sessão ativa');
            return;
        }
        const result = await agent.process(msg, sm.history(sess.ID));
        console.log('📥 Resultado completo:', result);
        console.log('📝 Resposta:', result?.response || '❌ SEM RESPOSTA');

        // 🔥 CORREÇÃO: Extrair código corretamente
        let codeContent = null;
        if (result?.code) {
            if (typeof result.code === 'string') {
                codeContent = result.code;
            } else if (result.code.code) {
                codeContent = result.code.code;
            } else if (result.code.raw) {
                codeContent = result.code.raw;
            } else if (Array.isArray(result.code.files) && result.code.files.length > 0) {
                codeContent = result.code.files.map(f => f.code || f.content || '').join('\n\n');
            } else {
                codeContent = JSON.stringify(result.code, null, 2);
            }
            console.log('📄 Código gerado:', codeContent ? '✅' : '❌');
            if (codeContent) console.log('   Primeiras linhas:', codeContent.substring(0, 100) + '...');
        } else {
            console.log('📄 Código: ❌ NENHUM');
        }
        return result;
    } catch (error) {
        console.error('❌ Erro:', error.message);
        console.error('Stack:', error.stack);
        throw error;
    }
};

// ===== FUNÇÃO PARA TESTAR APENAS A CHAVE E MODELO =====
window.testConnection = async function() {
    console.log('🔌 Testando conexão com OpenRouter...');
    try {
        const agent = window.agent;
        const cm = window.cm;
        const mm = window.mm;

        const key = cm?.getKey ? cm.getKey() : null;
        const model = mm?.getActive ? mm.getActive() : null;

        if (!key) {
            console.error('❌ Chave API não configurada');
            return;
        }
        if (!model) {
            console.error('❌ Modelo não selecionado');
            return;
        }

        console.log('📤 Enviando requisição de teste...');
        const result = await agent.sc.send(model, [
            { role: 'user', content: 'Responda apenas "OK" em português' }
        ], { temperature: 0.1, max_tokens: 10 });

        console.log('✅ Resposta:', result);
        return result;
    } catch (error) {
        console.error('❌ Erro:', error.message);
        console.error('Stack:', error.stack);
        throw error;
    }
};

console.log('✅ debugAgent() carregado!');
console.log('   Execute: debugAgent() para diagnóstico completo');
console.log('   Execute: testAgent("sua mensagem") para testar o agente');
console.log('   Execute: testConnection() para testar apenas a conexão com a API');
