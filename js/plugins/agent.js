// plugins/agent.js - Agente com tool calling (estilo Hermes)
import { Plugin } from '../core/plugin.js';

export const agentPlugin = new Plugin({
    name: 'agent',
    deps: ['config-api', 'config-model', 'config-skills', 'config-toolcall', 'history', 'profiles'],

    async init(p) {
        p._mode = false;
        p._maxIterations = 5;
        p.log('agente inicializado');
    },

    methods: {
        getMode() { return this._mode; },
                                      toggleMode() {
                                          this._mode = !this._mode;
                                          this.emit('modeChange', { mode: this._mode });
                                          return this._mode;
                                      },

                                      async process(message, history) {
                                          if (!this._mode) throw new Error('Agente desativado');

                                          const configModel = this.app.get('config-model');
                                          const configApi = this.app.get('config-api');
                                          const configSkills = this.app.get('config-skills');
                                          const toolcall = this.app.get('config-toolcall');
                                          const sc = this.app.getService('sc');

                                          const model = configModel.getActive();
                                          if (!model) throw new Error('Nenhum modelo selecionado');
                                          if (!sc) throw new Error('SecureClient não disponível');

                                          // Pega tools registradas e converte para schema OpenRouter
                                          const tools = toolcall ? toolcall.getTools() : [];
                                          const toolSchemas = tools.map(t => ({
                                              type: 'function',
                                              function: {
                                                  name: t.name,
                                                  description: t.description,
                                                  parameters: t.parameters || { type: 'object', properties: {} }
                                              }
                                          }));

                                          // Prepara mensagens
                                          const msgs = [...history];
                                          msgs.push({ role: 'user', content: message });

                                          let fullResponse = '';
                                          let iterations = 0;

                                          while (iterations < this._maxIterations) {
                                              iterations++;

                                              // Chama modelo com tools
                                              const payload = {
                                                  model,
                                                  messages: msgs,
                                                  temperature: 0.7,
                                                  max_tokens: 2000,
                                                  tools: toolSchemas,
                                                  tool_choice: 'auto'
                                              };

                                              // Usa SC para enviar (precisa de modificação para aceitar tools)
                                              const rawResponse = await this._callWithTools(sc, payload);
                                              const choice = rawResponse.choices[0];
                                              const msg = choice.message;

                                              msgs.push(msg);

                                              // Se não houver tool calls, acabou
                                              if (!msg.tool_calls || msg.tool_calls.length === 0) {
                                                  fullResponse = msg.content || 'Sem resposta';
                                                  break;
                                              }

                                              // Executa cada tool call
                                              for (const tc of msg.tool_calls) {
                                                  const toolName = tc.function.name;
                                                  const toolArgs = JSON.parse(tc.function.arguments);
                                                  const tool = tools.find(t => t.name === toolName);
                                                  if (!tool) {
                                                      msgs.push({
                                                          role: 'tool',
                                                          tool_call_id: tc.id,
                                                          content: `Tool "${toolName}" não encontrada`
                                                      });
                                                      continue;
                                                  }
                                                  try {
                                                      const result = await tool.handler(toolArgs);
                                                      msgs.push({
                                                          role: 'tool',
                                                          tool_call_id: tc.id,
                                                          content: typeof result === 'string' ? result : JSON.stringify(result)
                                                      });
                                                  } catch (e) {
                                                      msgs.push({
                                                          role: 'tool',
                                                          tool_call_id: tc.id,
                                                          content: `Erro ao executar tool: ${e.message}`
                                                      });
                                                  }
                                              }

                                              // Se chegou aqui, loop continua para nova chamada com resultados
                                          }

                                          if (iterations >= this._maxIterations && !fullResponse) {
                                              fullResponse = 'Máximo de iterações atingido.';
                                          }

                                          // Salva no histórico
                                          const historyPlugin = this.app.get('history');
                                          const sess = historyPlugin.getActive();
                                          if (sess) {
                                              historyPlugin.addMsg(sess.ID, fullResponse, 'output');
                                          }

                                          return { response: fullResponse, toolCalls: true };
                                      },

                                      // Método auxiliar para chamar SC com suporte a tools
                                      async _callWithTools(sc, payload) {
                                          // Precisamos modificar o SC.js para aceitar tools, ou fazer fetch direto
                                          // Por enquanto, fazemos fetch direto para não quebrar SC
                                          const configApi = this.app.get('config-api');
                                          const apiKey = configApi.getKey();
                                          const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                                              method: 'POST',
                                              headers: {
                                                  'Authorization': `Bearer ${apiKey}`,
                                                  'Content-Type': 'application/json',
                                                  'HTTP-Referer': window.location.origin,
                                                  'X-Title': 'Chat App - Agent'
                                              },
                                              body: JSON.stringify(payload)
                                          });
                                          if (!response.ok) {
                                              const err = await response.text();
                                              throw new Error(`API error: ${response.status} - ${err}`);
                                          }
                                          return await response.json();
                                      }
    }
});
