// server/routes/agent.js - 🚀 Rotas do Agente
import express from 'express';
import fs from 'fs';
import path from 'path';

const router = express.Router();

// Lista arquivos de uma pasta
router.post('/files/list', async (req, res) => {
    try {
        const { path: dirPath } = req.body;

        if (!dirPath) {
            return res.status(400).json({ error: 'Caminho não especificado' });
        }

        if (!fs.existsSync(dirPath)) {
            return res.status(404).json({ error: 'Diretório não encontrado' });
        }

        const files = fs.readdirSync(dirPath).map(name => {
            const fullPath = path.join(dirPath, name);
            const stat = fs.statSync(fullPath);
            const isDir = stat.isDirectory();

            return {
                name: name,
                path: fullPath,
                isDir: isDir,
                size: isDir ? '' : (stat.size / 1024).toFixed(1) + 'KB',
                                                  icon: isDir ? '📁' : '📄',
                                                  content: isDir ? null : fs.readFileSync(fullPath, 'utf-8')
            };
        });

        res.json({ files, path: dirPath });

    } catch (error) {
        console.error('[FILES] Erro:', error);
        res.status(500).json({ error: 'Erro ao listar arquivos' });
    }
});

// Lê um arquivo específico
router.post('/files/read', async (req, res) => {
    try {
        const { path: filePath } = req.body;

        if (!filePath) {
            return res.status(400).json({ error: 'Caminho não especificado' });
        }

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Arquivo não encontrado' });
        }

        const content = fs.readFileSync(filePath, 'utf-8');
        res.json({ content, path: filePath });

    } catch (error) {
        console.error('[FILES] Erro:', error);
        res.status(500).json({ error: 'Erro ao ler arquivo' });
    }
});

// Processa uma mensagem via agente
router.post('/agent/process', async (req, res) => {
    try {
        const { message, history, folderPath } = req.body;

        // Aqui você integraria com o agente
        // Por enquanto, apenas ecoa
        res.json({
            response: `Processado: ${message}`,
            code: '// Código gerado aqui',
            rag: null
        });

    } catch (error) {
        console.error('[AGENT] Erro:', error);
        res.status(500).json({ error: 'Erro ao processar mensagem' });
    }
});

export default router;
