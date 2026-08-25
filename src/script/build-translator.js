// src/scripts/build-translator.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteer.use(StealthPlugin());

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE_DIR = __dirname;
const CACHE_DIR = path.join(__dirname, '../../data/cache');

if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
}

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

const MAX_ITEMS = 64;
const CONCURRENCY_LIMIT = 3;
const SIMILARITY_THRESHOLD = 0.75; // Filtro de qualidade mínima para tradução validada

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

// Sanitiza mantendo caracteres alfanuméricos Unicode (preserva acentos pt-BR)
function sanitizeWord(word) {
    return word.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
}

console.log('📖 Carregando e limpando wordlists...');
let enWords = fs.readFileSync(EN_LIST, 'utf8')
.split('\n')
.map(sanitizeWord)
.filter(Boolean);

let ptWords = fs.readFileSync(PT_LIST, 'utf8')
.split('\n')
.map(sanitizeWord)
.filter(Boolean);

// Deduplica palavras sanitizadas
enWords = [...new Set(enWords)];
ptWords = [...new Set(ptWords)];

console.log(`✅ Palavras sanitizadas -> EN: ${enWords.length}, PT: ${ptWords.length}`);

console.log('\n🌐 Inicializando Chromium para autenticação Cloudflare...');
const browser = await puppeteer.launch({
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-web-security']
});

const initialPage = await browser.newPage();
await initialPage.setViewport({ width: 1280, height: 720 });
await initialPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36');

await initialPage.goto('https://openrouter.ai', { waitUntil: 'networkidle2' });
await sleep(10000);

async function getEmbeddingsViaChromium(targetPage, batch, batchId, label, modelIndex = 0, maxRetries = 3) {
    let attempt = 0;
    let delay = 4000;

    while (attempt < maxRetries) {
        const currentModel = MODELS_POOL[modelIndex % MODELS_POOL.length];
        try {
            attempt++;
            await sleep(400 + Math.random() * 400);

            const result = await targetPage.evaluate(async (apiKey, model, inputData) => {
                try {
                    const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${apiKey}`,
                            'Content-Type': 'application/json',
                            'HTTP-Referer': 'https://openrouter.ai'
                        },
                        body: JSON.stringify({ model: model, input: inputData })
                    });

                    if (response.status === 429) return { error: 429 };
                    const rawText = await response.text();
                    if (rawText.trim().startsWith('<')) return { error: response.status, message: 'HTML_BLOCKED' };
                    if (!response.ok) return { error: response.status, message: rawText };

                    const data = JSON.parse(rawText);
                    return { success: true, embeddings: data.data.map(item => item.embedding) };
                } catch (fetchErr) {
                    return { error: 'FETCH_ERROR', message: fetchErr.message };
                }
            }, OPENROUTER_API_KEY, currentModel, batch);

            if (result.error === 429) {
                await sleep(delay * Math.pow(2, attempt));
                continue;
            }

            if (result.error) throw new Error(`${result.message}`);

            if (result.success) {
                console.log(`✅ [${label} - Lote ${batchId}] Modelo: [${currentModel}]`);
                return result.embeddings;
            }
        } catch (error) {
            await sleep(delay * Math.pow(2, attempt));
        }
    }

    const nextModelIndex = (modelIndex + 1) % MODELS_POOL.length;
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

    const workers = Array.from({ length: Math.min(CONCURRENCY_LIMIT, batches.length) }, () => worker());
    await Promise.all(workers);
    return results.flat();
}

try {
    const ptEmbeddings = await getEmbeddingsInParallel(ptWords, 'PT');
    const enEmbeddings = await getEmbeddingsInParallel(enWords, 'EN');

    await initialPage.close();

    console.log('🧮 Mapeando dicionário bidirecional de tradução...');

    const enToPtDictionary = {};
    const ptToEnDictionary = {};
    const matchesArray = [];

    for (let i = 0; i < enWords.length; i++) {
        const en = enWords[i];
        const enVec = enEmbeddings[i];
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

        // Filtra ruídos de similaridade baixa
        if (bestPt && bestSim >= SIMILARITY_THRESHOLD) {
            enToPtDictionary[en] = { target: bestPt, similarity: Number(bestSim.toFixed(4)) };

            // Atualiza mapeamento reverso se tiver maior similaridade
            if (!ptToEnDictionary[bestPt] || ptToEnDictionary[bestPt].similarity < bestSim) {
                ptToEnDictionary[bestPt] = { target: en, similarity: Number(bestSim.toFixed(4)) };
            }

            matchesArray.push({ en, pt: bestPt, similarity: bestSim });
        }
    }

    // Ordena top correspondências para exibição
    matchesArray.sort((a, b) => b.similarity - a.similarity);

    console.log('\n🏆 Top 5 correspondências pós-limpeza:');
    matchesArray.slice(0, 5).forEach(({ en, pt, similarity }) => {
        console.log(`   ${en} → ${pt} (${similarity.toFixed(4)})`);
    });

    // Salva arquivo estruturado para uso imediato como módulo de tradução
    const translatorData = {
        metadata: {
            totalEnWords: enWords.length,
            totalPtWords: ptWords.length,
            translatedPairs: matchesArray.length,
            threshold: SIMILARITY_THRESHOLD
        },
        enToPt: enToPtDictionary,
        ptToEn: ptToEnDictionary
    };

    const dictPath = path.join(CACHE_DIR, 'pt-en-translator.json');
    fs.writeFileSync(dictPath, JSON.stringify(translatorData, null, 2));
    console.log(`\n💾 Dicionário compilado salvo em: ${dictPath}`);

} catch (err) {
    console.error('❌ Erro no processo:', err);
} finally {
    await browser.close();
}
