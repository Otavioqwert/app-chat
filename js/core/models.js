// js/core/models.js - Gerenciamento de modelos (MM integrado)
const K = 'chat_models';
const AK = 'chat_active_model';

let models = [];
let activeModel = null;

export function loadModels() {
    const st = localStorage.getItem(K);
    if (st) try { models = JSON.parse(st); if (!Array.isArray(models)) models = []; } catch(_) { models = []; }
    else {
        models = ['openai/gpt-3.5-turbo', 'openai/gpt-4', 'anthropic/claude-3-haiku', 'deepseek/deepseek-chat-v3.1:free'];
    }
    models = [...new Set(models)];
    const sa = localStorage.getItem(AK);
    activeModel = (sa && models.includes(sa)) ? sa : (models[0] || null);
    saveModels();
}

export function saveModels() {
    localStorage.setItem(K, JSON.stringify(models));
    if (activeModel) localStorage.setItem(AK, activeModel);
}

export function getModels() { return models; }
export function getActiveModel() { return activeModel; }
export function setActiveModel(m) {
    if (!models.includes(m)) return;
    activeModel = m;
    saveModels();
}

export function addModel(m) {
    const t = m.trim();
    if (!t || models.includes(t)) return;
    models.push(t);
    saveModels();
}

export function removeModel(m) {
    models = models.filter(x => x !== m);
    if (activeModel === m) activeModel = models[0] || null;
    saveModels();
}

export default {
    loadModels,
    saveModels,
    getModels,
    getActiveModel,
    setActiveModel,
    addModel,
    removeModel
};
