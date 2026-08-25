// js/core/history.js - Histórico centralizado (SM integrado)
import { getConfig } from './config.js';

const K_SESSIONS = 'chat_sessions';

let sessions = [];
let activeId = null;
let nextId = 1;

export function loadSessions() {
    const st = localStorage.getItem(K_SESSIONS);
    if (st) try {
        const d = JSON.parse(st);
        if (d.sessoes && d.proximoId) {
            sessions = d.sessoes.map(s => ({ ...s, fixado: s.fixado || false, nome: s.nome || `Chat ${s.ID}` }));
            nextId = d.proximoId;
            activeId = sessions.length ? sessions[0].ID : null;
            return;
        }
    } catch(_) {}
    // Inicializa com uma sessão
    sessions = [{ ID: 1, nome: 'Chat 1', fixado: false, mensagensInput: [], mensagensOutput: [] }];
    nextId = 2;
    activeId = 1;
    saveSessions();
}

export function saveSessions() {
    localStorage.setItem(K_SESSIONS, JSON.stringify({ sessoes: sessions, proximoId: nextId }));
}

export function getSessions() { return sessions; }
export function getActiveSession() { return sessions.find(s => s.ID === activeId) || null; }
export function setActiveSession(id) {
    activeId = id;
    saveSessions();
    return getActiveSession();
}

export function createSession(name) {
    const s = { ID: nextId++, nome: name || `Chat ${nextId-1}`, fixado: false, mensagensInput: [], mensagensOutput: [] };
    sessions.push(s);
    activeId = s.ID;
    saveSessions();
    return s;
}

export function deleteSession(id) {
    sessions = sessions.filter(s => s.ID !== id);
    if (activeId === id) activeId = sessions.length ? sessions[0].ID : null;
    if (!activeId) { const s = createSession(); activeId = s.ID; }
    saveSessions();
}

export function addMessage(id, text, type) {
    const s = sessions.find(s => s.ID === id);
    if (!s) return;
    if (type === 'input') s.mensagensInput.push(text);
    else s.mensagensOutput.push(text);
    // Limita histórico
    const max = getConfig('maxHistory') || 20;
    if (s.mensagensInput.length > max) s.mensagensInput = s.mensagensInput.slice(-max);
    if (s.mensagensOutput.length > max) s.mensagensOutput = s.mensagensOutput.slice(-max);
    saveSessions();
}

export function getHistory(id) {
    const s = sessions.find(s => s.ID === id);
    if (!s) return [];
    const h = [];
    const m = Math.max(s.mensagensInput.length, s.mensagensOutput.length);
    for (let i=0; i<m; i++) {
        if (i < s.mensagensInput.length) h.push({role:'user', content:s.mensagensInput[i]});
        if (i < s.mensagensOutput.length) h.push({role:'assistant', content:s.mensagensOutput[i]});
    }
    return h;
}

export function togglePin(id) {
    const s = sessions.find(s => s.ID === id);
    if (s) { s.fixado = !s.fixado; saveSessions(); }
}

export function moveSession(id, dir) {
    const i = sessions.findIndex(s => s.ID === id);
    if (i === -1) return;
    const ni = i + (dir === 'up' ? -1 : 1);
    if (ni < 0 || ni >= sessions.length) return;
    [sessions[i], sessions[ni]] = [sessions[ni], sessions[i]];
    saveSessions();
}

export function renameSession(id, name) {
    const s = sessions.find(s => s.ID === id);
    if (s) { s.nome = name.trim() || s.nome; saveSessions(); }
}

export default {
    loadSessions,
    saveSessions,
    getSessions,
    getActiveSession,
    setActiveSession,
    createSession,
    deleteSession,
    addMessage,
    getHistory,
    togglePin,
    moveSession,
    renameSession
};
