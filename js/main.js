// main.js
import app from './core/app.js';

import { configApiPlugin } from './plugins/config-api.js';
import { configModelPlugin } from './plugins/config-model.js';
import { configSkillsPlugin } from './plugins/config-skills.js';
import { configToolcallPlugin } from './plugins/config-toolcall.js';
import { historyPlugin } from './plugins/history.js';
import { profilesPlugin } from './plugins/profiles.js';
import { agentPlugin } from './plugins/agent.js';      // ← AGORA É REAL
import { chatPlugin } from './plugins/chat.js';
import { filesystemPlugin } from './tools/filesystem.js';
import { fileexplorerPlugin } from './tools/fileexplorer.js';

import SC from './SC.js';

app.register(configApiPlugin);
app.register(configModelPlugin);
app.register(configSkillsPlugin);
app.register(configToolcallPlugin);
app.register(historyPlugin);
app.register(profilesPlugin);
app.register(agentPlugin);           // ← AGENTE REAL
app.register(filesystemPlugin);
app.register(fileexplorerPlugin);
app.register(chatPlugin);

const sc = new SC(app);
app.inject('sc', sc);

app.start().then(() => {
    console.log('🚀 App iniciado com agente estilo Hermes!');
    console.log('Tools registradas:', app.get('config-toolcall')?.getTools().map(t => t.name));
});

window.__app = app;
