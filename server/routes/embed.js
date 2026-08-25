// server/routes/embed.js - 🧠 Rota para Embeddings
import express from 'express';

const router = express.Router();

router.post('/embed', async (req, res) => {
    try {
        const { text, model = 'perplexity/pplx-embed-v1-0.6b' } = req.body;

        if (!text) {
            return res.status(400).json({ error: 'Texto não fornecido' });
        }

        // Aqui você usaria a API da Perplexity ou OpenRouter
        // Por enquanto, simulamos um embedding de 768 dimensões
        const embedding = Array.from({ length: 768 }, () => Math.random() * 2 - 1);

        // Normaliza o embedding
        const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
        const normalized = embedding.map(val => val / norm);

        res.json({
            embedding: normalized,
            dimensions: normalized.length,
            model: model,
            textLength: text.length
        });

    } catch (error) {
        console.error('[EMBED] Erro:', error);
        res.status(500).json({ error: 'Erro ao gerar embedding' });
    }
});

export default router;
