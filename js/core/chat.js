// js/core/chat.js - 🧠 Funções centrais de chat (unifica normal, agent, pipeline, profiles)
import { getConfig, setConfig } from './config.js';
import * as History from './history.js';
import * as Profiles from './profiles.js';
import * as Models from './models.js';
import { sendToAPI } from './api.js';
import { executePipeline } from './pipeline.js';

/**
 * Envia uma mensagem (unificado)
 * Modos: 'normal', 'agent', 'pipeline'
 */
export async function sendMessage(msg, options = {}) {
    if (!msg.trim()) return;

    const sess = History.getActiveSession();
    if (!sess) {
        History.createSession();
        return sendMessage(msg, options);
    }

    // Adiciona mensagem do usuário
    History.addMessage(sess.ID, msg, 'input');

    const mode = options.mode || 'normal';
    const profile = options.profile || Profiles.getActiveProfile();

    // Determina o modo baseado no perfil
    let effectiveMode = mode;
    if (profile && profile.type === 'plan') effectiveMode = 'pipeline';
    else if (profile && profile.type === 'prompt') effectiveMode = 'prompt';
    else if (options.agentMode) effectiveMode = 'agent';

    let response = '';

    try {
        switch (effectiveMode) {
            case 'pipeline':
                response = await executePipeline(profile, msg, options);
                break;
            case 'agent':
                response = await runAgent(msg, options);
                break;
            case 'prompt':
                response = await runPrompt(msg, profile, options);
                break;
            case 'normal':
            default:
                response = await runNormal(msg, options);
                break;
        }
    } catch (error) {
        response = `❌ Erro: ${error.message}`;
        console.error('[chat] Erro:', error);
    }

    // Adiciona resposta
    History.addMessage(sess.ID, response, 'output');
    return response;
}

/**
 * Modo Normal (sem agente)
 */
async function runNormal(msg, options) {
    const model = Models.getActiveModel();
    if (!model) throw new Error('Nenhum modelo selecionado');

    const history = History.getHistory(History.getActiveSession().ID);
    const sysPrompt = options.systemPrompt || null;
    const msgs = [];
    if (sysPrompt) msgs.push({ role: 'system', content: sysPrompt });
    msgs.push(...history);
    msgs.push({ role: 'user', content: msg });

    const overrides = {
        temperature: options.temperature || getConfig('temperatura') || 0.7,
        max_tokens: options.max_tokens || getConfig('tokens') || 8192,
        top_p: options.topP || getConfig('topP') || 1
    };
    return await sendToAPI(model, msgs, overrides);
}

/**
 * Modo Prompt (com perfil)
 */
async function runPrompt(msg, profile, options) {
    const model = profile.model || Models.getActiveModel();
    if (!model) throw new Error('Nenhum modelo selecionado');

    const history = History.getHistory(History.getActiveSession().ID);
    const sysPrompt = profile.systemPrompt || null;
    const msgs = [];
    if (sysPrompt) msgs.push({ role: 'system', content: sysPrompt });
    msgs.push(...history);
    msgs.push({ role: 'user', content: msg });

    const overrides = {
        temperature: profile.config?.temperature || getConfig('temperatura') || 0.7,
        max_tokens: profile.config?.max_tokens || getConfig('tokens') || 8192,
        top_p: profile.config?.top_p || getConfig('topP') || 1
    };
    return await sendToAPI(model, msgs, overrides);
}

/**
 * Modo Agente (RAG + CodeGen)
 */
async function runAgent(msg, options) {
    // Usa o agente central (importado do Agent.js)
    const { default: Agent } = await import('../agent/Agent.js');
    const agentInstance = Agent.getInstance(); // precisa ser singleton
    if (!agentInstance) throw new Error('Agente não inicializado');
    const result = await agentInstance.process(msg, History.getHistory(History.getActiveSession().ID));
    return result.response || 'Sem resposta';
}

/**
 * Modo Pipeline (perfil plan)
 */
async function executePipeline(profile, msg, options) {
    // Reutiliza o executor de pipeline
    const { executePipeline } = await import('./pipeline.js');
    return await executePipeline(profile, msg, options);
}

export default {
    sendMessage
};
