// TO.js - Toast Manager
export default class TO {
    constructor() {
        this.c = document.getElementById('toastContainer');
        if (!this.c) {
            this.c = document.createElement('div');
            this.c.id = 'toastContainer';
            this.c.style.cssText = 'position:fixed;top:20px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:10px;max-width:400px;pointer-events:none;';
            document.body.appendChild(this.c);
        }
    }
    show(msg, type='error', dur=6000) {
        const t = document.createElement('div');
        t.className = 'toast';
        t.style.borderLeftColor = type === 'error' ? '#ff4444' : '#ffaa44';
        t.innerHTML = `<span class="toast-icon">${type === 'error' ? '❌' : '⚠️'}</span><span class="toast-msg">${msg}</span><button class="toast-close">×</button>`;
        this.c.appendChild(t);
        t.querySelector('.toast-close').addEventListener('click', () => t.remove());
        setTimeout(() => { if (t.parentNode) t.remove(); }, dur);
    }
}
