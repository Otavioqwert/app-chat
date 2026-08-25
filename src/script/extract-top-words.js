// src/scripts/extract-top-words.js
import fs from 'fs';
import readline from 'readline';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE_DIR = __dirname;

// ============================================================
// CONFIGURAÇÃO
// ============================================================
const EN_LIMIT = 15554;
const PT_LIMIT = 7777;

const EN_CORPUS = path.join(BASE_DIR, 'opus.en-pt-train.en');
const PT_CORPUS = path.join(BASE_DIR, 'opus.en-pt-train.pt');

// ============================================================
// FUNÇÃO PARA CONTAR FREQUÊNCIA E EXTRAIR TOP N
// ============================================================
async function countAndExtract(corpusFile, limit, lang) {
    console.log(`\n📖 Processando corpus ${lang.toUpperCase()}...`);
    const freq = {};
    let totalLines = 0;
    let totalTokens = 0;

    const rl = readline.createInterface({
        input: fs.createReadStream(corpusFile),
                                        crlfDelay: Infinity,
    });

    for await (const line of rl) {
        totalLines++;
        const tokens = line.toLowerCase()
        .split(/\s+/)
        .filter(w => w.length >= 2 && !/^\d+$/.test(w));
        totalTokens += tokens.length;
        for (const token of tokens) {
            freq[token] = (freq[token] || 0) + 1;
        }
        if (totalLines % 10000 === 0) {
            process.stdout.write(`\r   ${totalLines.toLocaleString()} linhas, ${totalTokens.toLocaleString()} tokens...`);
        }
    }

    console.log(`\n   ✅ ${totalLines.toLocaleString()} linhas, ${totalTokens.toLocaleString()} tokens.`);
    console.log(`   📊 ${Object.keys(freq).length} palavras únicas.`);

    // Ordena por frequência
    const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, limit).map(([word]) => word);

    return { freq, top };
}

// ============================================================
// EXECUTAR EM PARALELO
// ============================================================
console.log('\n⏳ Extraindo top palavras...');
const start = Date.now();

const [enResult, ptResult] = await Promise.all([
    countAndExtract(EN_CORPUS, EN_LIMIT, 'en'),
                                               countAndExtract(PT_CORPUS, PT_LIMIT, 'pt'),
]);

const elapsed = ((Date.now() - start) / 1000).toFixed(1);
console.log(`\n⏱️  Processamento concluído em ${elapsed}s.`);

// ============================================================
// SALVAR ARQUIVOS DE TEXTO
// ============================================================
const enFile = path.join(BASE_DIR, `top-${EN_LIMIT}-en.txt`);
const ptFile = path.join(BASE_DIR, `top-${PT_LIMIT}-pt.txt`);

fs.writeFileSync(enFile, enResult.top.join('\n'));
fs.writeFileSync(ptFile, ptResult.top.join('\n'));

console.log(`\n💾 Listas salvas:`);
console.log(`   EN (${EN_LIMIT} palavras): ${enFile}`);
console.log(`   PT (${PT_LIMIT} palavras): ${ptFile}`);

// ============================================================
// RESUMO
// ============================================================
console.log('\n📊 TOP 10 EN:');
enResult.top.slice(0, 10).forEach((w, i) => console.log(`   ${i+1}. ${w}`));

console.log('\n📊 TOP 10 PT:');
ptResult.top.slice(0, 10).forEach((w, i) => console.log(`   ${i+1}. ${w}`));

console.log('\n✅ Pronto! Agora use essas listas no validate-openrouter.js.');
