// js/agent/models.js - 📋 Configuração de Modelos do Agente

export const AGENT_MODELS = {
    rag: {
        default: 'inclusionai/ling-3.0-flash',
            fallback: 'mistralai/mistral-small-3.2-24b-instruct:free',
            options: [
                'inclusionai/ling-3.0-flash',
                'mistralai/mistral-small-3.2-24b-instruct:free',
                'google/gemini-2.5-flash-preview-09-2025',
            ]
    },
    main: {
        default: 'deepseek/deepseek-v4-pro-0813',
            fallback: 'deepseek/deepseek-chat-v3.1:free',
            options: [
                'deepseek/deepseek-v4-pro-0813',
                'deepseek/deepseek-v4-flash-0731',
                'deepseek/deepseek-chat-v3.1:free',
                'qwen/qwen3-coder:free'
            ]
    },
    code: {
        default: 'inclusionai/ling-3.0-flash',
            fallback: 'qwen/qwen3-coder:free',
            options: [
                'inclusionai/ling-3.0-flash',
                'qwen/qwen3-coder:free',
                'deepseek/deepseek-v4-flash-0731',
                'mistralai/mistral-large-2'
            ]
    }
};

export const AGENT_PARAMS = {
    rag: { temperature: 0.3, max_tokens: 500 },
    main: { temperature: 0.7, max_tokens: 2000 },
    code: { temperature: 0.4, max_tokens: 3000 }
};

export const PIPELINE_CONFIG = {
    steps: ['rag', 'main', 'code'],
    parallel: false,
    fallbackOnError: true
};

export const STORAGE_KEY = 'agent_config';
