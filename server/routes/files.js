// server/routes/files.js - 📁 Rota para arquivos do sistema real
import express from 'express';
import fs from 'fs';
import path from 'path';

const router = express.Router();

// ===== LISTA ARQUIVOS DE UMA PASTA REAL =====
router.post('/list', async (req, res) => {
    try {
        const { path: dirPath } = req.body;

        if (!dirPath) {
            return res.status(400).json({ error: 'Caminho não especificado' });
        }

        // Expande ~ para o home do usuário
        const expandedPath = dirPath.replace(/^~/, process.env.HOME || '/home');

        if (!fs.existsSync(expandedPath)) {
            return res.status(404).json({ error: 'Diretório não encontrado' });
        }

        const stat = fs.statSync(expandedPath);
        if (!stat.isDirectory()) {
            return res.status(400).json({ error: 'Caminho não é uma pasta' });
        }

        const files = fs.readdirSync(expandedPath).map(name => {
            const fullPath = path.join(expandedPath, name);
            try {
                const fileStat = fs.statSync(fullPath);
                const isDir = fileStat.isDirectory();

                return {
                    name: name,
                    path: fullPath,
                    isDir: isDir,
                    size: isDir ? '' : (fileStat.size / 1024).toFixed(1) + 'KB',
                                                       icon: isDir ? '📁' : '📄',
                                                       modified: fileStat.mtime
                };
            } catch (e) {
                return {
                    name: name,
                    path: fullPath,
                    isDir: false,
                    size: '',
                    icon: '❌',
                    modified: null
                };
            }
        });

        // Ordena: pastas primeiro
        files.sort((a, b) => {
            if (a.isDir && !b.isDir) return -1;
            if (!a.isDir && b.isDir) return 1;
            return a.name.localeCompare(b.name);
        });

        res.json({
            files,
            path: expandedPath,
            count: files.length
        });

    } catch (error) {
        console.error('[FILES] Erro ao listar:', error);
        res.status(500).json({ error: 'Erro ao listar arquivos: ' + error.message });
    }
});

// ===== LÊ UM ARQUIVO ESPECÍFICO =====
router.post('/read', async (req, res) => {
    try {
        const { path: filePath } = req.body;

        if (!filePath) {
            return res.status(400).json({ error: 'Caminho não especificado' });
        }

        const expandedPath = filePath.replace(/^~/, process.env.HOME || '/home');

        if (!fs.existsSync(expandedPath)) {
            return res.status(404).json({ error: 'Arquivo não encontrado' });
        }

        const stat = fs.statSync(expandedPath);
        if (stat.isDirectory()) {
            return res.status(400).json({ error: 'É uma pasta, não um arquivo' });
        }

        // Limite de tamanho para não travar
        if (stat.size > 1024 * 1024 * 10) { // 10MB
            return res.status(400).json({ error: 'Arquivo muito grande (>10MB)' });
        }

        const content = fs.readFileSync(expandedPath, 'utf-8');
        res.json({
            content,
            path: expandedPath,
            name: path.basename(expandedPath),
                 size: stat.size,
                 lines: content.split('\n').length
        });

    } catch (error) {
        console.error('[FILES] Erro ao ler:', error);
        res.status(500).json({ error: 'Erro ao ler arquivo: ' + error.message });
    }
});

// ===== LÊ MÚLTIPLOS ARQUIVOS DE UMA PASTA (PARA RAG) =====
router.post('/rag/load', async (req, res) => {
    try {
        const {
            path: dirPath,
            extensions = ['.js', '.txt', '.md', '.json', '.css', '.html', '.py', '.go', '.rs', '.c', '.cpp', '.h', '.hpp']
        } = req.body;

        if (!dirPath) {
            return res.status(400).json({ error: 'Caminho não especificado' });
        }

        const expandedPath = dirPath.replace(/^~/, process.env.HOME || '/home');

        if (!fs.existsSync(expandedPath)) {
            return res.status(404).json({ error: 'Diretório não encontrado' });
        }

        const files = [];
        const maxFiles = 500; // Limite para não travar
        let count = 0;

        function walkDir(dir) {
            if (count >= maxFiles) return;

            try {
                const items = fs.readdirSync(dir);
                for (const item of items) {
                    if (count >= maxFiles) break;

                    const fullPath = path.join(dir, item);
                    try {
                        const stat = fs.statSync(fullPath);
                        if (stat.isDirectory()) {
                            // Ignora node_modules, .git, etc
                            if (!['node_modules', '.git', 'dist', 'build', 'target', '.venv', 'venv'].includes(item)) {
                                walkDir(fullPath);
                            }
                        } else {
                            const ext = path.extname(item).toLowerCase();
                            if (extensions.includes(ext) && stat.size < 1024 * 1024) { // < 1MB
                                try {
                                    const content = fs.readFileSync(fullPath, 'utf-8');
                                    files.push({
                                        name: item,
                                        path: fullPath,
                                        content: content,
                                        size: stat.size,
                                        ext: ext,
                                        isDir: false
                                    });
                                    count++;
                                } catch (e) {
                                    // Ignora arquivos que não podem ser lidos
                                }
                            }
                        }
                    } catch (e) {
                        // Ignora itens que não podem ser acessados
                    }
                }
            } catch (e) {
                // Ignora pastas que não podem ser lidas
            }
        }

        walkDir(expandedPath);

        res.json({
            files: files,
            count: files.length,
            path: expandedPath,
            maxFiles: maxFiles,
            truncated: count >= maxFiles
        });

    } catch (error) {
        console.error('[FILES] Erro no RAG:', error);
        res.status(500).json({ error: 'Erro ao carregar arquivos para RAG: ' + error.message });
    }
});

// ===== ESCREVE UM ARQUIVO =====
router.post('/write', async (req, res) => {
    try {
        const { path: filePath, content } = req.body;

        if (!filePath) {
            return res.status(400).json({ error: 'Caminho não especificado' });
        }

        const expandedPath = filePath.replace(/^~/, process.env.HOME || '/home');

        // Garante que a pasta existe
        const dir = path.dirname(expandedPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        fs.writeFileSync(expandedPath, content, 'utf-8');

        res.json({
            success: true,
            path: expandedPath,
            size: content.length
        });

    } catch (error) {
        console.error('[FILES] Erro ao escrever:', error);
        res.status(500).json({ error: 'Erro ao escrever arquivo: ' + error.message });
    }
});

// ===== CRIA UMA PASTA =====
router.post('/mkdir', async (req, res) => {
    try {
        const { path: dirPath } = req.body;

        if (!dirPath) {
            return res.status(400).json({ error: 'Caminho não especificado' });
        }

        const expandedPath = dirPath.replace(/^~/, process.env.HOME || '/home');

        if (fs.existsSync(expandedPath)) {
            return res.status(400).json({ error: 'Pasta já existe' });
        }

        fs.mkdirSync(expandedPath, { recursive: true });

        res.json({
            success: true,
            path: expandedPath
        });

    } catch (error) {
        console.error('[FILES] Erro ao criar pasta:', error);
        res.status(500).json({ error: 'Erro ao criar pasta: ' + error.message });
    }
});

export default router;
