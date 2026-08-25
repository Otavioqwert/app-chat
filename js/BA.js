// BA.js - Badge Manager
export default class BA {
    constructor(eb, pm, cm) {
        this.eb = eb; this.pm = pm; this.cm = cm;
        this.el = document.getElementById('activeProfileBadge');
        if (!this.el) {
            const tb = document.getElementById('toolbar');
            if (tb) {
                this.el = document.createElement('span');
                this.el.id = 'activeProfileBadge';
                this.el.style.cssText = 'font-size:12px;color:#aaa;margin-left:8px;cursor:pointer;';
                this.el.title = 'Clique para gerenciar perfis';
                this.el.addEventListener('click', () => this.eb.emit('ui:openProfileManager'));
                tb.appendChild(this.el);
            }
        }
        this.update();
        this.eb.on('profile:activeChanged', () => this.update());
        this.eb.on('config:updated', () => this.update());
    }
    update() {
        const p = this.pm.getActive();
        if (p) {
            const eff = this.cm.effective(p);
            let label = `📌 ${p.name}`;
            if (p.type === 'prompt') {
                const parts = [];
                if (eff.temperatura !== undefined) parts.push(`temp:${eff.temperatura}`);
                if (eff.tokens) parts.push(`tokens:${eff.tokens}`);
                if (parts.length) label += ` (${parts.join(' | ')})`;
            } else if (p.type === 'plan') {
                label += ` (${p.steps?.length || 0} etapas)`;
            }
            this.el.textContent = label;
            this.el.style.color = '#4caf50';
        } else {
            this.el.textContent = '📌 Nenhum perfil ativo';
            this.el.style.color = '#888';
        }
    }
}
