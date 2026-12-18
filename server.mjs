import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Membaca .env tanpa paket tambahan.
function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnv();

const PORT = Number(process.env.PORT || 3000);
const HOST = '127.0.0.1';
const MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';
const MAX_BODY = 100_000;

const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.ogg': 'audio/ogg', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf'
};

function send(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > MAX_BODY) {
        reject(new Error('Ukuran permintaan terlalu besar.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); }
      catch { reject(new Error('Format permintaan tidak valid.')); }
    });
    req.on('error', reject);
  });
}

async function handleChat(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Metode permintaan tidak diizinkan.' });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return send(res, 503, {
      error: 'API key belum dipasang. Buka file .env, isi OPENAI_API_KEY, simpan, lalu jalankan ulang server.'
    });
  }

  let body;
  try { body = await readBody(req); }
  catch (error) { return send(res, 400, { error: error.message }); }

  const question = String(body.question || '').trim().slice(0, 4000);
  const websiteContext = String(body.websiteContext || '').slice(0, 22000);
  const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
  if (!question) return send(res, 400, { error: 'Pertanyaan masih kosong.' });

  const input = history
    .filter(item => item && ['user', 'assistant'].includes(item.role))
    .map(item => ({
      role: item.role,
      content: String(item.content || '').slice(0, 4000)
    }));
  // Pertanyaan terbaru sudah ada dalam history dari browser. Jika tidak, tambahkan.
  if (!input.length || input[input.length - 1].role !== 'user' || input[input.length - 1].content !== question) {
    input.push({ role: 'user', content: question });
  }
  input.push({
    role: 'user',
    content: 'KONTEKS WEBSITE AMARASIAUDIO (gunakan sebagai sumber utama tentang isi website):\n' +
      (websiteContext || 'Teks halaman tidak tersedia.') +
      '\n\nPertanyaan yang harus dijawab: ' + question
  });

  try {
    const apiResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        instructions: [
          'Kamu adalah Asisten AI resmi pada website edukasi AmarasiAudio.',
          'Jawab dalam Bahasa Indonesia yang jelas, ramah, dan mudah dipahami mahasiswa/pengguna.',
          'Prioritaskan informasi yang benar-benar terdapat dalam konteks website AmarasiAudio.',
          'Topik utama website adalah Audio Digital dan materi/cerita Amarasi serta Bahasa Dawan.',
          'Jika pertanyaan meminta fakta khusus Amarasi, terjemahan, nama tokoh, lokasi, atau sejarah yang tidak tersedia dalam konteks, jangan mengarang. Katakan dengan jujur bahwa informasi tersebut belum tersedia atau perlu diverifikasi.',
          'Untuk pertanyaan umum, berikan penjelasan yang membantu dan tandai jika penjelasan berasal dari pengetahuan umum, bukan isi website.',
          'Jangan mengaku telah menjalankan tindakan pada website kecuali perintah lokal memang menjalankannya.'
        ].join(' '),
        input,
        max_output_tokens: 800
      })
    });

    const result = await apiResponse.json().catch(() => ({}));
    if (!apiResponse.ok) {
      const detail = result?.error?.message || `OpenAI API merespons dengan status ${apiResponse.status}.`;
      const status = apiResponse.status === 401 ? 401 : apiResponse.status === 429 ? 429 : 502;
      return send(res, status, { error: detail });
    }

    const answer = (result.output || [])
      .filter(item => item.type === 'message')
      .flatMap(item => item.content || [])
      .filter(item => item.type === 'output_text')
      .map(item => item.text)
      .join('\n')
      .trim();

    if (!answer) return send(res, 502, { error: 'AI tidak mengembalikan teks jawaban. Silakan coba lagi.' });
    return send(res, 200, { answer });
  } catch (error) {
    console.error('OpenAI request failed:', error);
    return send(res, 502, { error: 'Tidak dapat terhubung ke layanan AI. Periksa koneksi internet dan coba lagi.' });
  }
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, `http://${HOST}:${PORT}`).pathname;
  if (pathname === '/api/chat') return handleChat(req, res);

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405); return res.end('Method Not Allowed');
  }

  let requested;
  try { requested = decodeURIComponent(pathname); }
  catch { res.writeHead(400); return res.end('Bad Request'); }
  if (requested === '/') requested = '/index.html';

  const filePath = path.resolve(ROOT, '.' + requested);
  if (!filePath.startsWith(ROOT + path.sep) || path.basename(filePath) === '.env' || requested.includes('/.git/')) {
    res.writeHead(403); return res.end('Forbidden');
  }

  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404); return res.end('Not Found');
    }
    res.writeHead(200, {
      'Content-Type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`AmarasiAudio berjalan di http://${HOST}:${PORT}`);
  console.log(`Model AI: ${MODEL}`);
  if (!process.env.OPENAI_API_KEY) console.log('Peringatan: OPENAI_API_KEY belum diatur pada file .env');
});
