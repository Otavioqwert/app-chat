// js/agent/Pipeline.js - 🔄 Orquestrador de Pipelines
import { PIPELINE_CONFIG } from './models.js';

export default class Pipeline {
    constructor(eb) {
        this.eb = eb;
        this.steps = PIPELINE_CONFIG.steps;
        this.results = {};
        this.currentStep = 0;
        this.isRunning = false;
        this.stepHandlers = {};
    }

    // Registra um handler para uma etapa
    registerStep(stepName, handler) {
        this.stepHandlers[stepName] = handler;
        return this;
    }

    // Executa o pipeline completo
    async execute(steps, context) {
        this.isRunning = true;
        this.results = {};
        this.currentStep = 0;

        this.eb.emit('pipeline:started', { steps, context });

        try {
            for (const step of steps) {
                this.currentStep = steps.indexOf(step);
                this.eb.emit('pipeline:step', {
                    step: step,
                    index: this.currentStep,
                    total: steps.length
                });

                try {
                    const handler = this.stepHandlers[step];
                    if (!handler) {
                        throw new Error(`Etapa ${step} não registrada`);
                    }

                    const result = await handler(context);
                    this.results[step] = result;

                    // Atualiza contexto para próxima etapa
                    context = { ...context, ...result };

                } catch (error) {
                    this.eb.emit('pipeline:stepError', {
                        step,
                        error: error.message
                    });

                    if (!PIPELINE_CONFIG.fallbackOnError) {
                        throw error;
                    }

                    this.results[step] = null;
                }
            }

            this.isRunning = false;
            this.eb.emit('pipeline:finished', { results: this.results });

            return this.results;

        } catch (error) {
            this.isRunning = false;
            this.eb.emit('pipeline:error', { error });
            throw error;
        }
    }

    getProgress() {
        return {
            current: this.currentStep,
            total: this.steps.length,
            percentage: this.steps.length > 0 ? (this.currentStep / this.steps.length) * 100 : 0,
            isRunning: this.isRunning,
            results: this.results
        };
    }

    cancel() {
        if (this.isRunning) {
            this.isRunning = false;
            this.eb.emit('pipeline:canceled');
            return true;
        }
        return false;
    }
}
