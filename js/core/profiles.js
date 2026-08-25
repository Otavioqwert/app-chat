// js/core/profiles.js - Gerenciamento de perfis (PM integrado)
const K = 'chat_profiles';
const AK = 'chat_active_profile_id';

let profiles = [];
let activeId = null;

export function loadProfiles() {
    try {
        const s = localStorage.getItem(K);
        if (s) { profiles = JSON.parse(s); }
    } catch(_) { profiles = []; }
    activeId = localStorage.getItem(AK) || null;
    if (!profiles.length) {
        // Cria perfil padrão
        profiles.push({
            id: 'default',
            name: 'Padrão',
            type: 'prompt',
            model: '',
            config: { temperature: 0.7, max_tokens: 8192, top_p: 1 },
            systemPrompt: '',
            steps: [],
            planFull: false
        });
        activeId = 'default';
        saveProfiles();
    }
}

export function saveProfiles() {
    localStorage.setItem(K, JSON.stringify(profiles));
    if (activeId) localStorage.setItem(AK, activeId);
}

export function getProfiles() { return profiles; }
export function getActiveProfile() { return profiles.find(p => p.id === activeId) || null; }
export function setActiveProfile(id) { activeId = id; saveProfiles(); }

export function createProfile(data) {
    const p = {
        id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2,6),
        name: data.name?.trim() || 'Perfil',
        type: data.type === 'plan' ? 'plan' : 'prompt',
        model: data.model || '',
        config: { temperature: data.config?.temperature ?? 0.7, max_tokens: data.config?.max_tokens ?? 8192, top_p: data.config?.top_p ?? 1 },
        systemPrompt: data.systemPrompt || '',
        steps: data.steps || [],
        planFull: data.planFull || false
    };
    profiles.push(p);
    saveProfiles();
    return p;
}

export function updateProfile(id, data) {
    const i = profiles.findIndex(p => p.id === id);
    if (i === -1) return null;
    const p = profiles[i];
    const updated = { ...p, ...data };
    profiles[i] = updated;
    saveProfiles();
    return updated;
}

export function deleteProfile(id) {
    profiles = profiles.filter(p => p.id !== id);
    if (activeId === id) activeId = profiles.length ? profiles[0].id : null;
    saveProfiles();
}

export function duplicateProfile(id) {
    const p = profiles.find(p => p.id === id);
    if (!p) return null;
    const copy = { ...p, id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2,6), name: p.name + ' (cópia)' };
    profiles.push(copy);
    saveProfiles();
    return copy;
}

export default {
    loadProfiles,
    saveProfiles,
    getProfiles,
    getActiveProfile,
    setActiveProfile,
    createProfile,
    updateProfile,
    deleteProfile,
    duplicateProfile
};
