// main.js - Entry point base
import '../src/scss/style.scss';

import EB from './EB.js';
import CM from './CM.js';
import PM from './PM.js';
import SM from './SM.js';
import MM from './MM.js';
import SC from './SC.js';
import PE from './PE.js';
import CC from './CC.js';
import UI from './UI.js';
import MO from './MO.js';
import TO from './TO.js';
import BA from './BA.js';
import PMM from './PPM.js';

// ===== INICIALIZAÇÃO BASE =====
const eb = new EB();
const cm = new CM(eb);
const pm = new PM(eb);
const sm = new SM(eb);
const mm = new MM(eb);
const sc = new SC(cm, eb);
const pe = new PE(sc, eb);
const cc = new CC(eb, sm, pm, cm, mm, sc, pe);
const ui = new UI(eb, sm, pm, cm, mm, cc);
const mo = new MO(eb, pm, cm);
const to = new TO();
const ba = new BA(eb, pm, cm);
const pmm = new PMM(eb, pm, cm, to);

// ===== EXPOR VARIÁVEIS BASE =====
window.eb = eb;
window.cm = cm;
window.sm = sm;
window.mm = mm;
window.sc = sc;
window.cc = cc;
window.ui = ui;

console.log('✅ Core inicializado (EB, CM, SM, MM, SC, CC, UI)');

// ===== CARREGA O AGENTE EM SEPARADO =====
import('./agent-setup.js').then(module => {
    module.setupAgent(eb, cm, sm, mm, sc, cc, ui, pm, to);
}).catch(err => {
    console.warn('⚠️ Agente não carregado:', err);
});
