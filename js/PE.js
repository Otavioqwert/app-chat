// PE.js - Pipeline Executor (modificado)
export default class PE {
    constructor(sc, eb) {
        this.sc = sc; // ← Agora usa SC
        this.eb = eb;
    }

    async exec(profile, userMsg, history, activeModel, onProgress) {
        if (!profile || profile.type !== 'plan') throw new Error('Não é pipeline.');
        const steps = profile.steps || [];
        if (!steps.length) throw new Error('Pipeline vazio.');
        const model = profile.model || activeModel || 'openai/gpt-3.5-turbo';
        const full = profile.planFull || false;
        const base = history.slice();
        const out = [];

        for (let i = 0; i < steps.length; i++) {
            const st = steps[i];
            const prompt = st.prompt?.trim() || '';
            const msgs = [];
            if (profile.systemPrompt) msgs.push({ role:'system', content:profile.systemPrompt });
            msgs.push(...base);
            msgs.push({ role:'user', content:userMsg });
            if (full) {
                for (const o of out) msgs.push({ role:'assistant', content:o });
            } else if (out.length) {
                msgs.push({ role:'assistant', content:out[out.length-1] });
            }
            if (prompt) msgs.push({ role:'system', content:prompt });

            const overrides = {
                temperature: st.temperature ?? profile.config?.temperature ?? 0.7,
                max_tokens: st.max_tokens ?? profile.config?.max_tokens ?? 8192,
                top_p: profile.config?.top_p ?? 1.0,
            };
            if (onProgress) onProgress(i+1, steps.length, prompt);
            try {
                // 🔒 USANDO SC
                const resp = await this.sc.send(model, msgs, overrides);
                out.push(resp);
            } catch(err) {
                throw new Error(`Etapa ${i+1}: ${err.message}`);
            }
        }
        return {
            final: out[out.length-1],
            intermediates: full ? out.slice(0, -1) : []
        };
    }
}
