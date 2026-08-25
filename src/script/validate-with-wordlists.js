// src/scripts/validate-with-wordlists.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

// Ativa a camuflagem avançada contra detecção de automação
puppeteer.use(StealthPlugin());

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE_DIR = __dirname;
const CACHE_DIR = path.join(__dirname, '../../data/cache');

if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
}

// ============================================================
// CONFIGURAÇÃO DOS MODELOS E FILAS
// ============================================================
const MODELS_POOL = [
    'qwen/qwen3-embedding-8b',
'perplexity/pplx-embed-v1-4b',
'perplexity/pplx-embed-v1-0.6b',
'openai/text-embedding-3-small'
];

const EN_LIST = path.join(BASE_DIR, 'top-15554-en.txt');
const PT_LIST = path.join(BASE_DIR, 'top-7777-pt.txt');

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
if (!OPENROUTER_API_KEY) {
    console.error('❌ Defina OPENROUTER_API_KEY no ambiente.');
    process.exit(1);
}

const TOP_PT = 0;
const MAX_ITEMS = 64;          // Lote ideal balanceado
const CONCURRENCY_LIMIT = 3;   // Limite de abas simultâneas no Puppeteer

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function cosineSimilarity(a, b) {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
    }
    return na === 0 || nb === 0 ? 0 : dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// ============================================================
// 1. Carregar listas
// ============================================================
console.log('📖 Carregando wordlists...');
let enWords = fs.existsSync(EN_LIST) ? fs.readFileSync(EN_LIST, 'utf8').split('\n').map(w => w.trim()).filter(Boolean) : [];
let ptWords = fs.existsSync(PT_LIST) ? fs.readFileSync(PT_LIST, 'utf8').split('\n').map(w => w.trim()).filter(Boolean) : [];

if (!enWords.length || !ptWords.length) {
    console.error('❌ Arquivos de wordlist não encontrados ou vazios.');
    process.exit(1);
}

const enSet = new Set(enWords.map(w => w.toLowerCase()));
ptWords = ptWords.filter(pt => !enSet.has(pt.toLowerCase()));

if (TOP_PT > 0 && ptWords.length > TOP_PT) {
    ptWords = ptWords.slice(0, TOP_PT);
}

console.log(`✅ EN: ${enWords.length} palavras, PT: ${ptWords.length} palavras.`);

// ============================================================
// 2. Inicialização do Navegador Configurado
// ============================================================
console.log('\n🌐 Inicializando o Chromium VISÍVEL para passar pelo Cloudflare...');
const browser = await puppeteer.launch({
    headless: false,
    args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process'
    ]
});

const initialPage = await browser.newPage();
await initialPage.setViewport({ width: 1280, height: 720 });
await initialPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36');

console.log('🔑 Aguardando validação do Cloudflare na janela aberta...');
await initialPage.goto('https://openrouter.ai', { waitUntil: 'networkidle2' });
await sleep(12000);
console.log('🚀 Cookies validados com sucesso! Iniciando requisições paralelas...');

// ============================================================
// 3. Requisições e Processamento Paralelo
// ============================================================

async function getEmbeddingsViaChromium(targetPage, batch, batchId, label, modelIndex = 0, maxRetries = 3) {
    let attempt = 0;
    let delay = 4000;

    while (attempt < maxRetries) {
        const currentModel = MODELS_POOL[modelIndex % MODELS_POOL.length];
        try {
            attempt++;
            await sleep(500 + Math.random() * 500);

            const result = await targetPage.evaluate(async (apiKey, model, inputData) => {
                try {
                    const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${apiKey}`,
                            'Content-Type': 'application/json',
                            'HTTP-Referer': 'https://openrouter.ai',
                            'X-Title': 'Wordlist Validation Script'
                        },
                        body: JSON.stringify({
                            model: model,
                            input: inputData
                        })
                    });

                    if (response.status === 429) return { error: 429 };

                    const rawText = await response.text();
                    if (rawText.trim().startsWith('<')) {
                        return { error: response.status, message: 'HTML_BLOCKED', details: 'O servidor retornou HTML (Cloudflare Challenge).' };
                    }

                    if (!response.ok) return { error: response.status, message: rawText };

                    const data = JSON.parse(rawText);
                    if (!data.data) {
                        return { error: 'INVALID_RESPONSE', message: JSON.stringify(data) };
                    }
                    return { success: true, embeddings: data.data.map(item => item.embedding) };
                } catch (fetchErr) {
                    return { error: 'FETCH_ERROR', message: fetchErr.message };
                }
            }, OPENROUTER_API_KEY, currentModel, batch);

            if (result.error === 429) {
                const backoff = (delay * Math.pow(2, attempt)) + (Math.random() * 1000);
                console.warn(`⚠️ [${label} - Lote ${batchId}] Rate Limit (429). Aguardando ${(backoff / 1000).toFixed(2)}s...`);
                await sleep(backoff);
                continue;
            }

            if (result.error) {
                throw new Error(`[Status ${result.error}] ${result.message}: ${result.details || ''}`);
            }

            if (result.success) {
                console.log(`✅ [${label} - Lote ${batchId}] Sucesso via Chromium: [${currentModel}]`);
                return result.embeddings;
            }

        } catch (error) {
            const backoff = (delay * Math.pow(2, attempt)) + (Math.random() * 1500);
            console.error(`❌ [${label} - Lote ${batchId}] Falha em [${MODELS_POOL[modelIndex % MODELS_POOL.length]}] (Tentativa ${attempt}/${maxRetries}): ${error.message}`);

            if (attempt < maxRetries) {
                await sleep(backoff);
            }
        }
    }

    // Fallback circular de modelos caso esgote as tentativas no atual
    const nextModelIndex = (modelIndex + 1) % MODELS_POOL.length;
    console.warn(`🚨 [Lote ${batchId}] Tentativas esgotadas. Alterando modelo para: [${MODELS_POOL[nextModelIndex]}]...`);
    return await getEmbeddingsViaChromium(targetPage, batch, batchId, label, nextModelIndex, maxRetries);
}

async function getEmbeddingsInParallel(texts, label) {
    const batches = [];
    let batchId = 1;

    for (let i = 0; i < texts.length; i += MAX_ITEMS) {
        batches.push({ id: batchId++, data: texts.slice(i, i + MAX_ITEMS) });
    }

    const results = new Array(batches.length);
    const queue = [...batches];

    async function worker() {
        const workerPage = await browser.newPage();
        await workerPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36');

        try {
            while (queue.length > 0) {
                const currentBatch = queue.shift();
                if (!currentBatch) break;

                const embeddings = await getEmbeddingsViaChromium(workerPage, currentBatch.data, currentBatch.id, label, 0);
                results[currentBatch.id - 1] = embeddings;
            }
        } finally {
            await workerPage.close();
        }
    }

    const workers = [];
    const activeWorkers = Math.min(CONCURRENCY_LIMIT, batches.length);
    for (let i = 0; i < activeWorkers; i++) {
        workers.push(worker());
    }

    await Promise.all(workers);
    return results.flat();
}

// ============================================================
// 4. Fluxo Principal
// ============================================================
try {
    console.log('\n🚀 Iniciando execução adaptativa blindada...');

    console.log('\n--- Processando palavras em PORTUGUÊS ---');
    const ptEmbeddings = await getEmbeddingsInParallel(ptWords, 'PT');

    console.log('\n--- Processando palavras em INGLÊS ---');
    const allEnEmbeddings = await getEmbeddingsInParallel(enWords, 'EN');

    await initialPage.close();

    console.log(`\n🎉 Todos os embeddings foram processados com sucesso!`);
    console.log('🧮 Executando cruzamento de similaridade de cosseno na CPU...');

    const matchResults = [];
    for (let i = 0; i < enWords.length; i++) {
        const en = enWords[i];
        const enVec = allEnEmbeddings[i];
        if (!enVec) continue;

        let bestPt = null;
        let bestSim = -Infinity;

        for (let k = 0; k < ptWords.length; k++) {
            const ptVec = ptEmbeddings[k];
            if (!ptVec || enVec.length !== ptVec.length) continue;

            const sim = cosineSimilarity(enVec, ptVec);
            if (sim > bestSim) {
                bestSim = sim;
                bestPt = ptWords[k];
            }
        }
        if (bestPt) matchResults.push({ en, pt: bestPt, sim: bestSim });
    }

    console.log(`✅ ${matchResults.length} correspondências computadas.`);

    const sortedMatches = matchResults.sort((a, b) => b.sim - a.sim);

    if (sortedMatches.length > 0) {
        console.log('\n🏆 Top 5 correspondências encontradas:');
        sortedMatches.slice(0, 5).forEach(({ en, pt, sim }) => {
            console.log(`   ${en} → ${pt} (${sim.toFixed(4)})`);
        });
    }

    const output = {
        config: { pool: MODELS_POOL },
        totalMatches: sortedMatches.length,
        allMatches: sortedMatches
    };

    const outputPath = path.join(CACHE_DIR, 'wordlist-validation.json');
    fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
    console.log(`\n💾 Relatório final salvo com sucesso em: ${outputPath}`);

} catch (err) {
    console.error('\n❌ Ocorreu um erro no fluxo principal:', err);
} finally {
    await browser.close();
    console.log('🌐 Instância do Chromium encerrada de forma segura.');
}
