// MR.js - Markdown Renderer
export class MR {
    render(t) {
        if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
            try { return marked.parse(t); } catch(_) {}
        }
        let h = this.escape(t);
        h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        h = h.replace(/\*(.+?)\*/g, '<em>$1</em>');
        h = h.replace(/`(.+?)`/g, '<code>$1</code>');
        h = h.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank">$1</a>');
        h = h.replace(/\n/g, '<br />');
        return h;
    }
    escape(t) { const d = document.createElement('div'); d.textContent = t; return d.innerHTML; }
    createElement(content, type) {
        const c = document.createElement('div'); c.className = `message ${type}`;
        const d = document.createElement('div'); d.className = 'message-content'; d.innerHTML = this.render(content);
        c.appendChild(d);
        const tb = document.createElement('div'); tb.className = 'message-toolbar';
        const btn = document.createElement('button'); btn.textContent = '📋 Copiar';
        btn.onclick = () => { navigator.clipboard?.writeText?.(content) || alert(content); };
        tb.appendChild(btn);
        c.appendChild(tb);
        return c;
    }
}
