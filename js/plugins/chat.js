// plugins/chat.js
import { Plugin } from '../core/plugin.js';
import { sanitizeMessages } from '../core/utils.js';

export const chatPlugin = new Plugin({
    name: 'chat',
    deps: ['config-api', 'config-model', 'config-skills', 'history', 'profiles', 'agent'],

    methods: {
        async send(text, options = {}) {
            const configApi = this.app.get('config-api');
            const configModel = this.app.get('config-model');
            const configSkills = this.app.get('config-skills');
            const history = this.app.get('history');
            const profiles = this.app.get('profiles');
            const agent = this.app.get('agent');
            const sc = this.app.getService('sc');

            const sess = history.getActive();
            if (!sess) {
                history.create();
                return this.send(text, options);
            }

            history.addMsg(sess.ID, text, 'input');
            this.app.emit('session:messageAdded', { id: sess.ID, text, type: 'input' });

            const mode = options.mode || 'auto';
            const profile = options.profile || profiles.getActive();

            if (mode === 'pipeline' || (mode === 'auto' && profile?.type === 'plan')) {
                return await this._pipeline(text, sess, profile, agent);
            } else if (mode === 'agent' || (mode === 'auto' && agent.getMode())) {
                return await this._agent(text, sess, agent);
            } else {
                return await this._normal(text, sess, profile, configApi, configModel, configSkills, sc);
            }
        }
    },

    async _normal(text, sess, profile, configApi, configModel, configSkills, sc) {
        const model = configModel.getActive();
        if (!model) throw new Error('Nenhum modelo selecionado');

        const msgs = [];
        if (profile?.type === 'prompt' && profile.systemPrompt) {
            msgs.push({ role: 'system', content: profile.systemPrompt });
        }
        const hist = this.app.get('history').getHistory(sess.ID);
        const maxHist = configApi.get('maxHistory') || 20;
        msgs.push(...hist.slice(-maxHist));
        msgs.push({ role: 'user', content: text });

        const mainConfig = configSkills.get('main') || {};
        const overrides = {
            temperature: profile?.config?.temperature ?? mainConfig.temperature ?? 0.7,
            max_tokens: profile?.config?.max_tokens ?? mainConfig.maxTokens ?? 8192,
            top_p: profile?.config?.top_p ?? 1.0
        };

        const cleaned = sanitizeMessages(msgs);
        if (!cleaned.length) throw new Error('Mensagens vazias');

        this.app.emit('chat:processing', { type: 'normal' });
        try {
            const resp = await sc.send(model, cleaned, overrides);
            this.app.get('history').addMsg(sess.ID, resp, 'output');
            this.app.emit('chat:finished', { response: resp });
            this.app.emit('session:messageAdded', { id: sess.ID, text: resp, type: 'output' });
            return resp;
        } catch (err) {
            this.app.emit('chat:error', { error: err });
            throw err;
        }
    },

    async _pipeline(text, sess, profile, agent) {
        if (!agent) throw new Error('Agente não disponível para pipeline');
        return await agent.process(text, this.app.get('history').getHistory(sess.ID));
    },

    async _agent(text, sess, agent) {
        if (!agent) throw new Error('Agente não disponível');
        return await agent.process(text, this.app.get('history').getHistory(sess.ID));
    }
});
