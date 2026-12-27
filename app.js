const STORAGE_HISTORY = 'gh_private_ai_history_v1';
const STORAGE_API_KEY = 'gh_private_ai_gemini_key_v1';
const STORAGE_API_VERSION = 'gh_private_ai_api_version_v1';
const STORAGE_MODEL = 'gh_private_ai_model_v1';
const STORAGE_RULES = 'gh_private_ai_rules_v1';
const STORAGE_SYSTEM = 'gh_private_ai_system_v1';

const DEFAULT_API_VERSION = 'v1beta';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

const chatBox = document.getElementById('chatBox');
const chatForm = document.getElementById('chatForm');
const promptInput = document.getElementById('promptInput');
const sendBtn = document.getElementById('sendBtn');
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const importFileInput = document.getElementById('importFileInput');
const clearBtn = document.getElementById('clearBtn');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const menuBtn = document.getElementById('menuBtn');
const menuDropdown = document.getElementById('menuDropdown');
const closeModalBtn = document.getElementById('closeModalBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const apiKeyInput = document.getElementById('apiKeyInput');
const apiVersionInput = document.getElementById('apiVersionInput');
const modelInput = document.getElementById('modelInput');
const rulesInput = document.getElementById('rulesInput');
const systemPromptInput = document.getElementById('systemPromptInput');

// Migrasi otomatis jika model lama masih tersimpan
const savedModel = localStorage.getItem(STORAGE_MODEL);
if (!savedModel || savedModel === 'gemini-2.5-flash' || savedModel === 'models/gemini-2.5-flash') {
  localStorage.setItem(STORAGE_MODEL, DEFAULT_MODEL);
}

let messages = [];
try {
  messages = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || '[]');
  if (!Array.isArray(messages)) messages = [];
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
  chatBox.querySelectorAll('.message').forEach((el) => el.remove());
  messages.forEach((m) => appendMessage(m.role, m.content));
}

function saveMessages() {
  localStorage.setItem(STORAGE_HISTORY, JSON.stringify(messages));
}

function normalizeMessages(rawList) {
  if (!Array.isArray(rawList)) return null;
  const cleaned = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const role =
      item.role === 'assistant' || item.role === 'model'
        ? 'assistant'
        : item.role === 'user'
        ? 'user'
        : null;
    const content = typeof item.content === 'string' ? item.content.trim() : '';
    if (role && content) {
      cleaned.push({ role, content });
    }
  }
  return cleaned;
}

function autoResizePrompt() {
  promptInput.style.height = 'auto';
  promptInput.style.height = `${Math.min(promptInput.scrollHeight, 140)}px`;
}

renderHistory();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('SW gagal register:', err);
    });
  });
}

// Menu dropdown (⋯)
menuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const isHidden = menuDropdown.classList.toggle('hidden');
  menuBtn.setAttribute('aria-expanded', String(!isHidden));
});

document.addEventListener('click', () => {
  menuDropdown.classList.add('hidden');
  menuBtn.setAttribute('aria-expanded', 'false');
});

[exportBtn, importBtn].forEach((btn) => {
  btn.addEventListener('click', () => {
    menuDropdown.classList.add('hidden');
    menuBtn.setAttribute('aria-expanded', 'false');
  });
});

// Export JSON
exportBtn.addEventListener('click', () => {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    apiVersion: localStorage.getItem(STORAGE_API_VERSION) || DEFAULT_API_VERSION,
    model: localStorage.getItem(STORAGE_MODEL) || DEFAULT_MODEL,
    rules: localStorage.getItem(STORAGE_RULES) || '',
    systemPrompt: localStorage.getItem(STORAGE_SYSTEM) || '',
    messages
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  const a = document.createElement('a');
  a.href = url;
  a.download = `sahabat-dimas-chat-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

// Import JSON
importBtn.addEventListener('click', () => {
  importFileInput.value = '';
  importFileInput.click();
});

importFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const rawMessages = Array.isArray(parsed) ? parsed : parsed?.messages;
    const imported = normalizeMessages(rawMessages);

    if (!imported) {
      throw new Error('Format JSON tidak valid.');
    }

    messages = imported;
    saveMessages();

    if (!Array.isArray(parsed)) {
      if (parsed.apiVersion === 'v1' || parsed.apiVersion === 'v1beta') {
        localStorage.setItem(STORAGE_API_VERSION, parsed.apiVersion);
      }
      if (typeof parsed.rules === 'string') {
        localStorage.setItem(STORAGE_RULES, parsed.rules.trim());
      }
      if (typeof parsed.systemPrompt === 'string') {
        localStorage.setItem(STORAGE_SYSTEM, parsed.systemPrompt.trim());
      }
      if (typeof parsed.model === 'string' && parsed.model.trim()) {
        const cleanModel =
          parsed.model.trim() === 'gemini-2.5-flash' ||
          parsed.model.trim() === 'models/gemini-2.5-flash'
            ? DEFAULT_MODEL
            : parsed.model.trim();
        localStorage.setItem(STORAGE_MODEL, cleanModel);
      }
    }

    chatBox.querySelectorAll('.message').forEach((el) => el.remove());
    if (messages.length === 0) {
      appendMessage('assistant', 'File JSON diimpor, tetapi kosong.');
    } else {
      renderHistory();
      appendMessage('assistant', `Berhasil mengimpor ${messages.length} pesan dari ${file.name}.`);
    }
  } catch (err) {
    appendMessage('assistant', `Import gagal: ${err.message}`, true);
  }
});

// Modal Pengaturan
settingsBtn.addEventListener('click', () => {
  apiKeyInput.value = localStorage.getItem(STORAGE_API_KEY) || '';
  apiVersionInput.value = localStorage.getItem(STORAGE_API_VERSION) || DEFAULT_API_VERSION;
  modelInput.value = localStorage.getItem(STORAGE_MODEL) || DEFAULT_MODEL;
  rulesInput.value = localStorage.getItem(STORAGE_RULES) || '';
  systemPromptInput.value = localStorage.getItem(STORAGE_SYSTEM) || '';
  settingsModal.classList.remove('hidden');
});

closeModalBtn.addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

saveSettingsBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  const apiVersion = apiVersionInput.value === 'v1' ? 'v1' : 'v1beta';
  const model = (modelInput.value || DEFAULT_MODEL).trim();
  const rules = rulesInput.value.trim();
  const sys = systemPromptInput.value.trim();

  if (key) localStorage.setItem(STORAGE_API_KEY, key);
  else localStorage.removeItem(STORAGE_API_KEY);

  localStorage.setItem(STORAGE_API_VERSION, apiVersion);
  localStorage.setItem(STORAGE_MODEL, model);
  localStorage.setItem(STORAGE_RULES, rules);
  localStorage.setItem(STORAGE_SYSTEM, sys);
  settingsModal.classList.add('hidden');
});

clearBtn.addEventListener('click', () => {
  messages = [];
  localStorage.removeItem(STORAGE_HISTORY);
  chatBox.querySelectorAll('.message').forEach((el) => el.remove());
  appendMessage('assistant', 'Riwayat chat sudah dibersihkan.');
});

promptInput.addEventListener('input', autoResizePrompt);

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
    appendMessage('assistant', 'API Key belum diisi. Klik "Setelan" dulu.', true);
    settingsBtn.click();
    return;
  }

  const apiVersion = localStorage.getItem(STORAGE_API_VERSION) || DEFAULT_API_VERSION;
  const model = localStorage.getItem(STORAGE_MODEL) || DEFAULT_MODEL;
  const rules = localStorage.getItem(STORAGE_RULES) || '';
  const systemPrompt = localStorage.getItem(STORAGE_SYSTEM) || '';

  messages.push({ role: 'user', content: text });
  saveMessages();
  appendMessage('user', text);
  promptInput.value = '';
  autoResizePrompt();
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

    const combinedSystem = [
      rules ? `PERATURAN WAJIB:\n${rules}` : '',
      systemPrompt
    ]
      .filter(Boolean)
      .join('\n\n');

    if (combinedSystem) {
      payload.systemInstruction = { parts: [{ text: combinedSystem }] };
    }

    const endpoint = `https://generativelanguage.googleapis.com/${encodeURIComponent(apiVersion)}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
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
    saveMessages();
  } catch (err) {
    loadingEl.classList.add('error');
    loadingEl.textContent = `Gagal: ${err.message}`;
  } finally {
    sendBtn.disabled = false;
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});
