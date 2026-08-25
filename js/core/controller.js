// core/Controller.js
import { Model } from './Model.js';

export class Controller {
    constructor(model) {
        this.model = model;
        this.plugins = {};
    }

    // Registra um plugin (módulo)
    registerPlugin(name, plugin) {
        this.plugins[name] = plugin;
        plugin.init(this);
    }

    // Ações gerais
    sendMessage(text, options = {}) {
        // Delega para o plugin de chat
        if (this.plugins.chat) {
            return this.plugins.chat.send(text, options);
        }
        throw new Error('Chat plugin not registered');
    }

    // Ações do agente
    toggleAgent() {
        const current = this.model.get('agentMode');
        this.model.set('agentMode', !current);
        return !current;
    }

    // Ações de sessão
    createSession(name) {
        const sessions = this.model.get('sessions');
        const id = Date.now();
        const newSession = { id, name: name || `Chat ${id}`, messages: [] };
        sessions.push(newSession);
        this.model.set('sessions', sessions);
        this.model.set('activeSessionId', id);
        return newSession;
    }

    deleteSession(id) {
        let sessions = this.model.get('sessions');
        sessions = sessions.filter(s => s.id !== id);
        this.model.set('sessions', sessions);
        if (this.model.get('activeSessionId') === id) {
            this.model.set('activeSessionId', sessions.length ? sessions[0].id : null);
        }
    }

    // Ações de modelos
    addModel(name) {
        const models = this.model.get('models');
        if (!models.includes(name)) {
            models.push(name);
            this.model.set('models', models);
            if (!this.model.get('activeModel')) this.model.set('activeModel', name);
        }
    }

    removeModel(name) {
        let models = this.model.get('models');
        models = models.filter(m => m !== name);
        this.model.set('models', models);
        if (this.model.get('activeModel') === name) {
            this.model.set('activeModel', models.length ? models[0] : null);
        }
    }

    // Ações de perfis
    createProfile(data) {
        const profiles = this.model.get('profiles');
        const id = 'p_' + Date.now();
        const profile = { id, ...data };
        profiles.push(profile);
        this.model.set('profiles', profiles);
        return profile;
    }

    deleteProfile(id) {
        let profiles = this.model.get('profiles');
        profiles = profiles.filter(p => p.id !== id);
        this.model.set('profiles', profiles);
        if (this.model.get('activeProfileId') === id) {
            this.model.set('activeProfileId', null);
        }
    }

    // ... outros métodos
}
