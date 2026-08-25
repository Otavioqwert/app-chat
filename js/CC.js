// CC.js - Chat Controller (modificado)
export default class CC {
    constructor(eb, sm, pm, cm, mm, sc, pe) {
        this.eb = eb;
        this.sm = sm;
        this.pm = pm;
        this.cm = cm;
        this.mm = mm;
        this.sc = sc; // ← Agora usa SC em vez de AC
        this.pe = pe;
        this.abort = null;
        this.canceled = false;
    }

    _trimHistory(history) {
        const max = Math.min(Math.max(this.cm.g('maxHistory') || 20, 2), 100);
        return history.slice(-max);
    }

    async send(msg) {
        if (!msg.trim()) return;
        const sess = this.sm.getActive(); if (!sess) return;
        const model = this.mm.getActive(); if (!model) return;
        const prof = this.pm.getActive();

        this.sm.addMsg(sess.ID, msg, 'input');

        if (prof?.type === 'plan') {
            const hist = this.sm.history(sess.ID); hist.pop();
            const trimmed = this._trimHistory(hist);
            this.eb.emit('chat:processing', { type:'pipeline', profile:prof });
            this.abort = new AbortController();
            try {
                const res = await this.pe.exec(prof, msg, trimmed, model, (c,t,p) => {
                    this.eb.emit('chat:progress', { current:c, total:t, prompt:p });
                });
                this.sm.addMsg(sess.ID, res.final, 'output');
                if (prof.planFull && res.intermediates?.length) {
                    for (const inter of res.intermediates) {
                        this.sm.addMsg(sess.ID, `[INTERMEDIÁRIO] ${inter}`, 'output');
                    }
                }
                this.eb.emit('chat:finished', { result:res });
            } catch(err) {
                if (err.message.includes('Cancelado')) this.eb.emit('chat:canceled');
                else { this.sm.addMsg(sess.ID, `[ERRO] ${err.message}`, 'output'); this.eb.emit('chat:error', { error:err }); }
            } finally { this.abort = null; this.eb.emit('chat:done'); }
            return;
        }

        // ===== NORMAL (usando SC) =====
        const hist = this.sm.history(sess.ID);
        const trimmed = this._trimHistory(hist);
        let overrides = {};
        let sysPrompt = null;
        if (prof?.type === 'prompt') {
            const eff = this.cm.effective(prof);
            overrides = {
                temperature: eff.temperatura,
                max_tokens: eff.tokens,
                top_p: eff.topP,
            };
            sysPrompt = prof.systemPrompt || null;
        }
        const msgs = [];
        if (sysPrompt) msgs.push({ role:'system', content:sysPrompt });
        msgs.push(...trimmed);
        msgs.push({ role:'user', content:msg });

        this.eb.emit('chat:processing', { type:'normal' });
        this.abort = new AbortController();
        try {
            // 🔒 USANDO SC EM VEZ DE AC
            const resp = await this.sc.send(model, msgs, overrides);
            this.sm.addMsg(sess.ID, resp, 'output');
            this.eb.emit('chat:finished', { response:resp });
        } catch(err) {
            if (err.message.includes('Cancelado')) this.eb.emit('chat:canceled');
            else { this.sm.addMsg(sess.ID, `[ERRO] ${err.message}`, 'output'); this.eb.emit('chat:error', { error:err }); }
        } finally { this.abort = null; this.eb.emit('chat:done'); }
    }

    cancel() {
        if (this.abort) { this.abort.abort(); this.canceled = true; this.eb.emit('chat:canceled'); }
    }
}
