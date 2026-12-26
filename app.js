const STORAGE_HISTORY = 'gh_private_ai_history_v1';
const STORAGE_API_KEY = 'gh_private_ai_gemini_key_v1';
const STORAGE_MODEL = 'gh_private_ai_model_v1';
const STORAGE_SYSTEM = 'gh_private_ai_system_v1';

const chatBox = document.getElementById('chatBox');
const chatForm = document.getElementById('chatForm');
const promptInput = document.getElementById('promptInput');
const sendBtn = document.getElementById('sendBtn');
const clearBtn = document.getElementById('clearBtn');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const apiKeyInput = document.getElementById('apiKeyInput');
const modelInput = document.getElementById('modelInput');
const systemPromptInput = document.getElementById('systemPromptInput');

let messages = [];
try {
  messages = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || '[]');
} catch {
  messages = [];
}

function appendMessage(role, text, isError = false) {
  const div = document.createElement('div');
  div.className = `message ${role}${isError ? ' error' : ''}`;
  div.textContent = text;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
  return div;
}

function renderHistory() {
  if (messages.length === 0) return;
  chatBox.innerHTML = '';
  messages.forEach((m) => appendMessage(m.role, m.content));
}

renderHistory();

// Registrasi Service Worker dengan scope subpath repo otomatis
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('SW gagal register:', err);
    });
  });
}

// Modal Pengaturan
settingsBtn.addEventListener('click', () => {
  apiKeyInput.value = localStorage.getItem(STORAGE_API_KEY) || '';
  modelInput.value = localStorage.getItem(STORAGE_MODEL) || 'gemini-2.5-flash';
  systemPromptInput.value = localStorage.getItem(STORAGE_SYSTEM) || '';
  settingsModal.classList.remove('hidden');
});

closeModalBtn.addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

saveSettingsBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  const model = (modelInput.value || 'gemini-2.5-flash').trim();
  const sys = systemPromptInput.value.trim();

  if (key) localStorage.setItem(STORAGE_API_KEY, key);
  else localStorage.removeItem(STORAGE_API_KEY);

  localStorage.setItem(STORAGE_MODEL, model);
  localStorage.setItem(STORAGE_SYSTEM, sys);
  settingsModal.classList.add('hidden');
});

clearBtn.addEventListener('click', () => {
  messages = [];
  localStorage.removeItem(STORAGE_HISTORY);
  chatBox.innerHTML = '';
  appendMessage('assistant', 'Riwayat chat sudah dibersihkan.');
});

promptInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    chatForm.requestSubmit();
  }
});

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = promptInput.value.trim();
  if (!text) return;

  const apiKey = localStorage.getItem(STORAGE_API_KEY) || '';
  if (!apiKey) {
    appendMessage('assistant', 'API Key belum diisi. Klik "API Key & Setelan" dulu.', true);
    settingsBtn.click();
    return;
  }

  const model = localStorage.getItem(STORAGE_MODEL) || 'gemini-2.5-flash';
  const systemPrompt = localStorage.getItem(STORAGE_SYSTEM) || '';

  messages.push({ role: 'user', content: text });
  localStorage.setItem(STORAGE_HISTORY, JSON.stringify(messages));
  appendMessage('user', text);
  promptInput.value = '';
  sendBtn.disabled = true;

  const loadingEl = appendMessage('assistant', 'Sedang berpikir...');

  try {
    const contents = messages
      .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));

    const payload = {
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 8192
      }
    };

    if (systemPrompt) {
      payload.systemInstruction = { parts: [{ text: systemPrompt }] };
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `HTTP ${res.status}`);
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ||
      'Tidak ada balasan teks.';

    loadingEl.textContent = reply;
    messages.push({ role: 'assistant', content: reply });
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(messages));
  } catch (err) {
    loadingEl.classList.add('error');
    loadingEl.textContent = `Gagal: ${err.message}`;
  } finally {
    sendBtn.disabled = false;
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});
