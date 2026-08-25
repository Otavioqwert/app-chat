// server.js - Versão Completa com Rota Segura + File System Real
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Importa rotas de arquivos
import filesRoutes from './server/routes/files.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// ===== MIDDLEWARES =====
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// ===== ROTAS DE ARQUIVOS (File System Real) =====
app.use('/api/files', filesRoutes);

// ===== HEALTH CHECK =====
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
           secure: true,
           version: '2.0.0'
  });
});

// ===== ROTA SEGURA (COM CRIPTOGRAFIA) =====
app.post('/api/secure', async (req, res) => {
  try {
    const {
      model,
      messages,
      temperature = 0.7,
      top_p = 1.0,
      max_tokens = 2048,
      encryptedKey,
      sessionKey,
      top_k,
      min_p,
      frequency_penalty,
      presence_penalty
    } = req.body;

    // Validações básicas
    if (!model) {
      return res.status(400).json({ error: 'Modelo não especificado' });
    }
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Mensagens inválidas' });
    }

    // ===== DESCRIPTOGRAFIA DA CHAVE =====
    let apiKey = '';
    if (encryptedKey && sessionKey) {
      try {
        // Converte Base64 URL-safe para padrão
        let base64 = encryptedKey.replace(/-/g, '+').replace(/_/g, '/');
        while (base64.length % 4) base64 += '=';

        const binary = Buffer.from(base64, 'base64');
        const keyBytes = Buffer.from(sessionKey, 'utf-8');
        const decrypted = Buffer.alloc(binary.length);

        for (let i = 0; i < binary.length; i++) {
          decrypted[i] = binary[i] ^ keyBytes[i % keyBytes.length];
        }

        apiKey = decrypted.toString('utf-8');
        apiKey = apiKey.replace(/\0/g, '').trim();
        apiKey = apiKey.replace(/[^\x20-\x7E]/g, '');

        console.log(`[SECURE] 🔑 Chave descriptografada (${apiKey.length} caracteres)`);

      } catch (e) {
        console.error('[SECURE] ❌ Erro ao descriptografar:', e.message);
        return res.status(400).json({
          error: 'Falha ao descriptografar a chave API'
        });
      }
    }

    // Prioridade: chave descriptografada > .env
    const effectiveApiKey = apiKey || process.env.OPENROUTER_API_KEY;

    if (!effectiveApiKey) {
      console.error('[SECURE] ❌ Nenhuma chave API disponível');
      return res.status(400).json({
        error: 'Chave API não fornecida. Configure no modal ou no .env'
      });
    }

    // 🛡️ LIMPEZA FINAL
    const cleanKey = effectiveApiKey.replace(/[^\x20-\x7E]/g, '').trim();

    if (!cleanKey || cleanKey.length < 10) {
      return res.status(400).json({
        error: 'Chave API inválida'
      });
    }

    console.log(`[SECURE] 📤 Enviando requisição para OpenRouter`);
    console.log(`[SECURE] 🤖 Modelo: ${model}`);
    console.log(`[SECURE] 🌡️ Temperatura: ${temperature}`);
    console.log(`[SECURE] 💬 Mensagens: ${messages.length}`);
    console.log(`[SECURE] 🔑 Chave: ${cleanKey.length} caracteres`);

    // ===== CONSTRÓI PAYLOAD =====
    const payload = {
      model,
      messages,
      temperature,
      top_p,
      max_tokens,
    };

    if (top_k !== undefined) payload.top_k = top_k;
    if (min_p !== undefined) payload.min_p = min_p;
    if (frequency_penalty !== undefined) payload.frequency_penalty = frequency_penalty;
    if (presence_penalty !== undefined) payload.presence_penalty = presence_penalty;

    // ===== CHAMA OPENROUTER =====
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cleanKey}`,
        'HTTP-Referer': req.headers.origin || 'http://localhost:3000',
        'X-Title': 'Chat App - Secure'
      },
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();

    // ===== TRATAMENTO DE ERROS =====
    if (!response.ok) {
      console.error(`[SECURE] ❌ Erro: ${response.status}`);

      let errorData;
      try {
        errorData = JSON.parse(responseText);
        console.error(`[SECURE] Mensagem: ${errorData.error?.message || 'Erro desconhecido'}`);
      } catch (e) {
        errorData = { error: `Erro HTTP ${response.status}` };
        console.error(`[SECURE] Resposta: ${responseText.substring(0, 100)}...`);
      }

      return res.status(response.status).json({
        error: errorData.error?.message || errorData.error || `Erro HTTP ${response.status}`
      });
    }

    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      console.error('[SECURE] ❌ Resposta não é JSON');
      return res.status(500).json({
        error: 'Resposta inválida da OpenRouter'
      });
    }

    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      console.error('[SECURE] ❌ Resposta com formato inesperado');
      return res.status(500).json({
        error: 'Resposta da OpenRouter com formato inesperado'
      });
    }

    const contentPreview = data.choices[0].message.content?.substring(0, 30) || '';
    console.log(`[SECURE] ✅ Resposta recebida (${contentPreview}...)`);

    res.json(data);

  } catch (error) {
    console.error('[SECURE] 💥 Erro interno:', error.message);
    res.status(500).json({
      error: 'Erro interno do servidor'
    });
  }
});

// ===== ROTA LEGADA (COMPATIBILIDADE) =====
app.post('/api/chat', async (req, res) => {
  try {
    const {
      model,
      messages,
      temperature = 0.7,
      top_p = 1.0,
      max_tokens = 2048,
      apiKey
    } = req.body;

    if (!model) {
      return res.status(400).json({ error: 'Modelo não especificado' });
    }
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Mensagens inválidas' });
    }

    const effectiveApiKey = apiKey || process.env.OPENROUTER_API_KEY;
    if (!effectiveApiKey) {
      return res.status(400).json({ error: 'Chave API não fornecida' });
    }

    const payload = {
      model,
      messages,
      temperature,
      top_p,
      max_tokens,
    };
    if (req.body.top_k) payload.top_k = req.body.top_k;
    if (req.body.min_p) payload.min_p = req.body.min_p;
    if (req.body.frequency_penalty) payload.frequency_penalty = req.body.frequency_penalty;
    if (req.body.presence_penalty) payload.presence_penalty = req.body.presence_penalty;

    console.log(`[API] 📤 Modelo: ${model} | ${messages.length} msgs`);

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${effectiveApiKey}`,
        'HTTP-Referer': req.headers.origin || 'http://localhost:3000',
        'X-Title': 'Chat App'
      },
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();

    if (!response.ok) {
      console.error(`[API] ❌ Erro: ${response.status}`);
      let errorData;
      try {
        errorData = JSON.parse(responseText);
      } catch (e) {
        errorData = { error: `Erro HTTP ${response.status}` };
      }
      return res.status(response.status).json({
        error: errorData.error?.message || errorData.error || `Erro HTTP ${response.status}`
      });
    }

    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      console.error('[API] ❌ Resposta não é JSON');
      return res.status(500).json({ error: 'Resposta inválida da OpenRouter' });
    }

    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      console.error('[API] ❌ Resposta com formato inesperado');
      return res.status(500).json({ error: 'Resposta da OpenRouter com formato inesperado' });
    }

    console.log('[API] ✅ Resposta recebida');
    res.json(data);

  } catch (error) {
    console.error('[API] 💥 Erro:', error.message);
    res.status(500).json({
      error: 'Erro interno do servidor'
    });
  }
});

// ===== SERVE STATIC FILES =====
app.use(express.static(path.join(__dirname, 'dist')));

// ===== FALLBACK PARA SPA =====
app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// ===== INICIA SERVIDOR =====
app.listen(PORT, () => {
  console.log('═══════════════════════════════════════════════');
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);

  const hasKey = !!process.env.OPENROUTER_API_KEY;
  console.log(`🔑 Chave API (.env): ${hasKey ? '✅ Configurada' : '❌ Não configurada'}`);

  console.log(`🔒 Rota segura: /api/secure (ativa)`);
  console.log(`📡 Rota legada: /api/chat (ativa)`);
  console.log(`📁 Rota de arquivos: /api/files (ativa)`);
  console.log('═══════════════════════════════════════════════');
});
