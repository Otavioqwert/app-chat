// js/agent/CodeGen.js - 💻 Code Generator
import { AGENT_MODELS, AGENT_PARAMS } from './models.js';

export default class CodeGen {
    constructor(eb, sc) {
        this.eb = eb;
        this.sc = sc;
        this.model = AGENT_MODELS.code.default;
        this.params = { ...AGENT_PARAMS.code };
        this.language = 'javascript';
        this.framework = null;
    }

    setParams(params) {
        this.params = { ...this.params, ...params };
    }

    setLanguage(lang) {
        this.language = lang;
        this.eb.emit('codegen:languageChanged', { lang });
    }

    async generate(message, response, context = null) {
        this.eb.emit('codegen:started', { message, language: this.language });

        const prompt = this._buildPrompt(message, response, context);

        try {
            const result = await this.sc.send(this.model, [
                {
                    role: 'system',
                    content: this._getSystemPrompt()
                },
                {
                    role: 'user',
                    content: prompt
                }
            ], {
                temperature: this.params.temperature,
                max_tokens: this.params.max_tokens
            });

            const parsed = this._parseCode(result);

            this.eb.emit('codegen:finished', {
                code: parsed.code,
                language: this.language,
                files: parsed.files
            });

            return parsed;

        } catch (error) {
            this.eb.emit('codegen:error', { error });
            throw error;
        }
    }

    _buildPrompt(message, response, context) {
        let prompt = `Gere código ${this.language} para a seguinte requisição:

        REQUISIÇÃO: ${message}

        RESPOSTA BASE: ${response}`;

        if (context) {
            prompt += `\n\nCONTEXTO ADICIONAL:\n${context}`;
        }

        if (this.framework) {
            prompt += `\n\nFRAMEWORK: ${this.framework}`;
        }

        prompt += `

        REQUISITOS DO CÓDIGO:
        1. Código completo e funcional
        2. Comentários em português
        3. Boas práticas da linguagem
        4. Tratamento de erros
        5. Formatação limpa

        ENTREGA:`;

        return prompt;
    }

    _getSystemPrompt() {
        return `Você é um especialista em geração de código.
        Sua tarefa é gerar código ${this.language} limpo, eficiente e bem documentado.

        REGRAS:
        - Use boas práticas
        - Adicione comentários explicativos
        - Inclua tratamento de erros
        - Separe em arquivos quando necessário
        - Use nomes descritivos

        FORMATO DE RESPOSTA:
        \`\`\`${this.language}
        // código aqui
        \`\`\`

        Para múltiplos arquivos:
        \`\`\`${this.language}:arquivo1.js
        // código
        \`\`\`
        \`\`\`${this.language}:arquivo2.js
        // código
        \`\`\``;
    }

    _parseCode(response) {
        const files = [];
        const codeBlockRegex = /```(\w+)(?::([^`]+))?\n([\s\S]*?)```/g;
        let match;
        let mainCode = '';

        while ((match = codeBlockRegex.exec(response)) !== null) {
            const [, lang, filename, code] = match;
            const name = filename || this._generateFileName(lang);
            files.push({
                name: name,
                language: lang,
                code: code.trim()
            });
            if (!mainCode) mainCode = code.trim();
        }

        if (files.length === 0) {
            mainCode = response;
            files.push({
                name: this._generateFileName(this.language),
                       language: this.language,
                       code: response.trim()
            });
        }

        return {
            code: mainCode,
            files: files,
            language: this.language,
            raw: response
        };
    }

    _generateFileName(lang) {
        const extensions = {
            javascript: 'index.js',
            python: 'main.py',
            html: 'index.html',
            css: 'styles.css',
            json: 'data.json',
            typescript: 'index.ts',
            jsx: 'App.jsx',
            tsx: 'App.tsx'
        };
        return extensions[lang] || `code.${lang}`;
    }

    setFramework(framework) {
        this.framework = framework;
        this.eb.emit('codegen:frameworkChanged', { framework });
    }
}
