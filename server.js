const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const MY_ACCESS_TOKEN = process.env.MY_ACCESS_TOKEN;

if (!GEMINI_API_KEY || GEMINI_API_KEY.includes('ISI_DENGAN')) {
  console.warn('[PERINGATAN] GEMINI_API_KEY belum diisi dengan benar di file .env!');
}
if (!MY_ACCESS_TOKEN || MY_ACCESS_TOKEN.includes('ganti_dengan')) {
  console.warn('[PERINGATAN] MY_ACCESS_TOKEN belum diganti dengan token rahasia di file .env!');
}

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '*').split(',').map(o => o.trim());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Ditolak oleh CORS'));
  }
}));

app.use(express.json({ limit: '2mb' }));

// Sajikan file frontend PWA dari folder public/
app.use(express.static(path.join(__dirname, 'public')));

// Middleware autentikasi token pribadi kamu
function requireToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : req.headers['x-api-token'];

  if (!MY_ACCESS_TOKEN) {
    return res.status(500).json({ error: 'MY_ACCESS_TOKEN belum disetel di server.' });
  }
  if (!token || token !== MY_ACCESS_TOKEN) {
    return res.status(401).json({ error: 'Token akses tidak valid atau tidak ditemukan.' });
  }
  next();
}

// Health check sederhana
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', model: GEMINI_MODEL });
});

// Endpoint utama chat (dipakai PWA & web lain)
app.post('/api/chat', requireToken, async (req, res) => {
  try {
    if (!GEMINI_API_KEY || GEMINI_API_KEY.includes('ISI_DENGAN')) {
      return res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi di server.' });
    }

    const { messages, systemPrompt } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Parameter messages wajib berupa array dan tidak boleh kosong.' });
    }

    // Konversi format { role: 'user'|'assistant', content: '...' } ke format Gemini
    const contents = messages
      .filter(m => m && typeof m.content === 'string' && m.content.trim().length > 0)
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));

    if (contents.length === 0) {
      return res.status(400).json({ error: 'Tidak ada pesan valid untuk dikirim.' });
    }

    const payload = {
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 8192
      }
    };

    if (systemPrompt && typeof systemPrompt === 'string' && systemPrompt.trim()) {
      payload.systemInstruction = {
        parts: [{ text: systemPrompt.trim() }]
      };
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      const errMsg = data?.error?.message || `Error dari Gemini API (${response.status})`;
      return res.status(response.status).json({ error: errMsg });
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map(p => p.text || '')
      .join('') || 'Maaf, tidak ada teks balasan dari model.';

    res.json({ reply, model: GEMINI_MODEL });
  } catch (err) {
    console.error('[ERROR /api/chat]', err);
    res.status(500).json({ error: 'Terjadi kesalahan internal server: ' + err.message });
  }
});

// Fallback SPA ke index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server AI pribadi berjalan di http://localhost:${PORT}`);
});
