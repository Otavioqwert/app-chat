// src/scripts/analyze-articles.js
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { pipeline } from 'stream/promises';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTICLES_DIR = path.join(__dirname, '../../data/articles/en');

// ------------------------------------------------------------
// Utilitários
// ------------------------------------------------------------
function tokenize(text) {
    return text.toLowerCase()
    .replace(/[^a-záéíóúãõâêôç' ]/g, ' ')  // mantém letras e apóstrofo
    .split(/\s+/)
    .filter(w => w.length >= 2 && !/^\d+$/.test(w));
}

function countWords(tokens) {
    const freq = {};
    for (const w of tokens) {
        freq[w] = (freq[w] || 0) + 1;
    }
    return freq;
}

function getSentenceCount(text) {
    // Conta sentenças por pontuação final (. ! ?)
    const matches = text.match(/[.!?]+/g);
    return matches ? matches.length : 1;
}

// ------------------------------------------------------------
// Processa um único artigo
// ------------------------------------------------------------
async function processArticle(filePath) {
    const content = await fs.readFile(filePath, 'utf8');
    const tokens = tokenize(content);
    const freq = countWords(tokens);
    const uniqueWords = Object.keys(freq).length;
    const totalWords = tokens.length;
    const sentenceCount = getSentenceCount(content);
    const avgSentenceLength = sentenceCount > 0 ? totalWords / sentenceCount : 0;
    const lexicalRichness = uniqueWords / totalWords;

    return {
        fileName: path.basename(filePath),
        totalWords,
        uniqueWords,
        lexicalRichness,
        avgSentenceLength,
        freq,
        content: content.slice(0, 100) + '...', // amostra do texto
    };
}

// ------------------------------------------------------------
// Função principal
// ------------------------------------------------------------
async function main() {
    console.log('📂 Lendo artigos de:', ARTICLES_DIR);

    // Lê todos os arquivos .txt na pasta
    let files;
    try {
        files = await fs.readdir(ARTICLES_DIR);
    } catch (err) {
        console.error(`❌ Pasta não encontrada: ${ARTICLES_DIR}`);
        console.log('   Crie a pasta e coloque 100 arquivos .txt dentro.');
        process.exit(1);
    }

    const txtFiles = files.filter(f => f.endsWith('.txt'));
    if (txtFiles.length === 0) {
        console.log('❌ Nenhum arquivo .txt encontrado.');
        return;
    }

    console.log(`📄 ${txtFiles.length} artigos encontrados.`);

    // Processa todos em paralelo (Promise.all)
    const start = Date.now();
    const results = await Promise.all(
        txtFiles.map(file => processArticle(path.join(ARTICLES_DIR, file)))
    );
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);

    console.log(`✅ Processados ${results.length} artigos em ${elapsed}s`);

    // ------------------------------------------------------------
    // Agrega estatísticas globais
    // ------------------------------------------------------------
    const globalFreq = {};
    let totalWordsAll = 0;
    let totalUniqueAll = 0;
    let totalSentences = 0;

    for (const r of results) {
        totalWordsAll += r.totalWords;
        totalUniqueAll += r.uniqueWords;
        totalSentences += r.totalWords / r.avgSentenceLength; // aproximado
        for (const [word, count] of Object.entries(r.freq)) {
            globalFreq[word] = (globalFreq[word] || 0) + count;
        }
    }

    const avgLexicalRichness = totalUniqueAll / results.length;
    const globalAvgSentenceLength = totalSentences > 0 ? totalWordsAll / totalSentences : 0;

    // Top 100 palavras mais frequentes
    const sorted = Object.entries(globalFreq).sort((a, b) => b[1] - a[1]);
    const top100 = sorted.slice(0, 100).map(([word, count]) => ({ word, count }));

    // ------------------------------------------------------------
    // Salva relatório
    // ------------------------------------------------------------
    const report = {
        totalArticles: results.length,
        totalWords: totalWordsAll,
        averageWordsPerArticle: totalWordsAll / results.length,
        globalLexicalRichness: totalUniqueAll / totalWordsAll,
        avgLexicalRichness: avgLexicalRichness,
        globalAvgSentenceLength,
        top100,
        articleDetails: results.map(r => ({
            fileName: r.fileName,
            totalWords: r.totalWords,
            uniqueWords: r.uniqueWords,
            lexicalRichness: r.lexicalRichness,
            avgSentenceLength: r.avgSentenceLength,
            sample: r.content,
        })),
    };

    const outputFile = path.join(__dirname, '../../data/reports/en-articles-report.json');
    await fs.mkdir(path.dirname(outputFile), { recursive: true });
    await fs.writeFile(outputFile, JSON.stringify(report, null, 2));

    console.log(`💾 Relatório salvo em: ${outputFile}`);
    console.log('📊 Top 10 palavras mais frequentes:');
    top100.slice(0, 10).forEach(({ word, count }, i) => {
        console.log(`  ${i + 1}. ${word} (${count})`);
    });
}

main().catch(console.error);
