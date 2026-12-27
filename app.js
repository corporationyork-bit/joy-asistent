const STORAGE_HISTORY = 'gh_private_ai_history_v1';
const STORAGE_API_KEY = 'gh_private_ai_gemini_key_v1';
const STORAGE_API_VERSION = 'gh_private_ai_api_version_v1';
const STORAGE_MODEL = 'gh_private_ai_model_v1';
const STORAGE_RULES = 'gh_private_ai_rules_v1';
const STORAGE_SYSTEM = 'gh_private_ai_system_v1';
const STORAGE_BRAND_NAME = 'gh_private_ai_brand_name_v1';
const STORAGE_TAGLINE = 'gh_private_ai_tagline_v1';
const STORAGE_LOGO = 'gh_private_ai_logo_v1';

const DEFAULT_API_VERSION = 'v1beta';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_BRAND_NAME = 'sahabat dimas';
const DEFAULT_TAGLINE = 'tipu semuanya dengan senyum';
const DEFAULT_LOGO = './icons/icon-512.png';

const chatBox = document.getElementById('chatBox');
const chatWatermark = document.getElementById('chatWatermark');
const brandTitle = document.getElementById('brandTitle');
const brandTagline = document.getElementById('brandTagline');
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
const resetLogoBtn = document.getElementById('resetLogoBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');

const brandNameInput = document.getElementById('brandNameInput');
const taglineInput = document.getElementById('taglineInput');
const logoUrlInput = document.getElementById('logoUrlInput');
const logoFileInput = document.getElementById('logoFileInput');
const apiKeyInput = document.getElementById('apiKeyInput');
const apiVersionInput = document.getElementById('apiVersionInput');
const modelInput = document.getElementById('modelInput');
const rulesInput = document.getElementById('rulesInput');
const systemPromptInput = document.getElementById('systemPromptInput');

let pendingLogoData = null;

// Migrasi otomatis jika model lama masih tersimpan
const savedModel = localStorage.getItem(STORAGE_MODEL);
if (!savedModel || savedModel === 'gemini-2.5-flash' || savedModel === 'models/gemini-2.5-flash') {
  localStorage.setItem(STORAGE_MODEL, DEFAULT_MODEL);
}

function applyBranding() {
  const name = localStorage.getItem(STORAGE_BRAND_NAME) || DEFAULT_BRAND_NAME;
  const tagline = localStorage.getItem(STORAGE_TAGLINE) || DEFAULT_TAGLINE;
  const logo = localStorage.getItem(STORAGE_LOGO) || DEFAULT_LOGO;

  brandTitle.textContent = name;
  brandTagline.textContent = tagline;
  document.title = `${name} // Private Terminal`;

  if (chatWatermark) {
    chatWatermark.src = logo;
    chatWatermark.onerror = () => {
      if (chatWatermark.src !== DEFAULT_LOGO) {
        chatWatermark.src = DEFAULT_LOGO;
      }
    };
  }
}

applyBranding();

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
  const savedLogo = localStorage.getItem(STORAGE_LOGO) || DEFAULT_LOGO;
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    brandName: localStorage.getItem(STORAGE_BRAND_NAME) || DEFAULT_BRAND_NAME,
    tagline: localStorage.getItem(STORAGE_TAGLINE) || DEFAULT_TAGLINE,
    logo: savedLogo.startsWith('data:') ? DEFAULT_LOGO : savedLogo,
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
      if (typeof parsed.brandName === 'string' && parsed.brandName.trim()) {
        localStorage.setItem(STORAGE_BRAND_NAME, parsed.brandName.trim());
      }
      if (typeof parsed.tagline === 'string') {
        localStorage.setItem(STORAGE_TAGLINE, parsed.tagline.trim());
      }
      if (typeof parsed.logo === 'string' && parsed.logo.trim()) {
        localStorage.setItem(STORAGE_LOGO, parsed.logo.trim());
      }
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
      applyBranding();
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

// Modal Pengaturan & Peraturan
settingsBtn.addEventListener('click', () => {
  pendingLogoData = null;
  logoFileInput.value = '';
  brandNameInput.value = localStorage.getItem(STORAGE_BRAND_NAME) || DEFAULT_BRAND_NAME;
  taglineInput.value = localStorage.getItem(STORAGE_TAGLINE) || DEFAULT_TAGLINE;
  const savedLogo = localStorage.getItem(STORAGE_LOGO) || DEFAULT_LOGO;
  logoUrlInput.value = savedLogo.startsWith('data:') ? '(gambar lokal terpilih)' : savedLogo;
  apiKeyInput.value = localStorage.getItem(STORAGE_API_KEY) || '';
  apiVersionInput.value = localStorage.getItem(STORAGE_API_VERSION) || DEFAULT_API_VERSION;
  modelInput.value = localStorage.getItem(STORAGE_MODEL) || DEFAULT_MODEL;
  rulesInput.value = localStorage.getItem(STORAGE_RULES) || '';
  systemPromptInput.value = localStorage.getItem(STORAGE_SYSTEM) || '';
  settingsModal.classList.remove('hidden');
});

logoFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    pendingLogoData = String(reader.result || '');
    logoUrlInput.value = file.name;
  };
  reader.readAsDataURL(file);
});

resetLogoBtn.addEventListener('click', () => {
  pendingLogoData = null;
  logoFileInput.value = '';
  logoUrlInput.value = DEFAULT_LOGO;
  localStorage.setItem(STORAGE_LOGO, DEFAULT_LOGO);
  applyBranding();
});

closeModalBtn.addEventListener('click', () => {
  pendingLogoData = null;
  settingsModal.classList.add('hidden');
});

saveSettingsBtn.addEventListener('click', () => {
  const brandName = (brandNameInput.value || DEFAULT_BRAND_NAME).trim();
  const tagline = taglineInput.value.trim();
  const logoInputVal = logoUrlInput.value.trim();
  const key = apiKeyInput.value.trim();
  const apiVersion = apiVersionInput.value === 'v1' ? 'v1' : 'v1beta';
  const model = (modelInput.value || DEFAULT_MODEL).trim();
  const rules = rulesInput.value.trim();
  const sys = systemPromptInput.value.trim();

  localStorage.setItem(STORAGE_BRAND_NAME, brandName);
  localStorage.setItem(STORAGE_TAGLINE, tagline);

  if (pendingLogoData) {
    localStorage.setItem(STORAGE_LOGO, pendingLogoData);
  } else if (logoInputVal && !logoInputVal.startsWith('(gambar lokal terpilih)')) {
    localStorage.setItem(STORAGE_LOGO, logoInputVal);
  }

  if (key) localStorage.setItem(STORAGE_API_KEY, key);
  else localStorage.removeItem(STORAGE_API_KEY);

  localStorage.setItem(STORAGE_API_VERSION, apiVersion);
  localStorage.setItem(STORAGE_MODEL, model);
  localStorage.setItem(STORAGE_RULES, rules);
  localStorage.setItem(STORAGE_SYSTEM, sys);

  applyBranding();
  pendingLogoData = null;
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
