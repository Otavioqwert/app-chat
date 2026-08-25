// js/agent/index.js - 🎯 Entry Point do Agente

export { default as Agent } from './Agent.js';
export { default as RAG } from './RAG.js';
export { default as CodeGen } from './CodeGen.js';
export { default as FileExplorer } from './FileExplorer.js';
export { default as FileSystem } from './FileSystem.js';
export { default as FileSystemUI } from './FileSystemUI.js';
export { default as Pipeline } from './Pipeline.js';
export { default as AgentConfig } from './AgentConfig.js';
export { default as PromptPersistent } from './PromptPersistent.js';
export { default as ResponseLogger } from './ResponseLogger.js';

export { AGENT_MODELS, AGENT_PARAMS, PIPELINE_CONFIG, STORAGE_KEY } from './models.js';

export function createAgent(eb, cm, mm, sc) {
    return new Agent(eb, cm, mm, sc);
}

export function createFileExplorer(eb) {
    return new FileExplorer(eb);
}

export function createAgentConfig(eb, agent) {
    return new AgentConfig(eb, agent);
}

export function createFileSystem(eb, sessionId) {
    return new FileSystem(eb, sessionId);
}

export function createFileSystemUI(eb, fileSystem) {
    return new FileSystemUI(eb, fileSystem);
}
