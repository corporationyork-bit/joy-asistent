const STORAGE_SESSIONS = 'gh_private_ai_sessions_v1';
const STORAGE_ACTIVE_SESSION = 'gh_private_ai_active_session_v1';
const STORAGE_HISTORY = 'gh_private_ai_history_v1';
const STORAGE_API_KEY = 'gh_private_ai_gemini_key_v1';
const STORAGE_API_VERSION = 'gh_private_ai_api_version_v1';
const STORAGE_MODEL = 'gh_private_ai_model_v1';
const STORAGE_SYSTEM = 'gh_private_ai_system_v1';
const STORAGE_BRAND_NAME = 'gh_private_ai_brand_name_v1';
const STORAGE_TAGLINE = 'gh_private_ai_tagline_v1';
const STORAGE_LOGO = 'gh_private_ai_logo_v1';
const STORAGE_PIN_HASH = 'gh_private_ai_pin_hash_v1';

const DEFAULT_API_VERSION = 'v1beta';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_IMAGE_MODEL = 'imagen-3.0-generate-002';
const DEFAULT_BRAND_NAME = 'sahabat dimas';
const DEFAULT_TAGLINE = 'tipu semuanya dengan senyum';
const DEFAULT_LOGO = './icon-512.jpg';

const chatBox = document.getElementById('chatBox');
const chatWatermark = document.getElementById('chatWatermark');
const brandTitle = document.getElementById('brandTitle');
const brandTagline = document.getElementById('brandTagline');
const chatForm = document.getElementById('chatForm');
const promptInput = document.getElementById('promptInput');
const sendBtn = document.getElementById('sendBtn');
const attachBtn = document.getElementById('attachBtn');
const attachFileInput = document.getElementById('attachFileInput');
const attachPreview = document.getElementById('attachPreview');
const attachThumb = document.getElementById('attachThumb');
const attachName = document.getElementById('attachName');
const removeAttachBtn = document.getElementById('removeAttachBtn');

const newSessionBtn = document.getElementById('newSessionBtn');
const sessionsBtn = document.getElementById('sessionsBtn');
const sessionsModal = document.getElementById('sessionsModal');
const sessionsList = document.getElementById('sessionsList');
const closeSessionsModalBtn = document.getElementById('closeSessionsModalBtn');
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
const resetAppBtn = document.getElementById('resetAppBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');

const pinModal = document.getElementById('pinModal');
const pinModalTitle = document.getElementById('pinModalTitle');
const pinModalDesc = document.getElementById('pinModalDesc');
const pinInput = document.getElementById('pinInput');
const closePinModalBtn = document.getElementById('closePinModalBtn');
const submitPinBtn = document.getElementById('submitPinBtn');

const brandNameInput = document.getElementById('brandNameInput');
const taglineInput = document.getElementById('taglineInput');
const logoFileInput = document.getElementById('logoFileInput');
const apiKeyInput = document.getElementById('apiKeyInput');
const apiVersionInput = document.getElementById('apiVersionInput');
const modelInput = document.getElementById('modelInput');
const changePinInput = document.getElementById('changePinInput');
const systemPromptInput = document.getElementById('systemPromptInput');

let pendingLogoData = null;
let pendingAttachment = null; // { name, mimeType, base64, dataUrl, textContent }
let pinMode = 'verify';

const savedModel = localStorage.getItem(STORAGE_MODEL);
if (!savedModel || savedModel === 'gemini-2.5-flash' || savedModel === 'models/gemini-2.5-flash') {
  localStorage.setItem(STORAGE_MODEL, DEFAULT_MODEL);
}

function createSession(title = 'Sesi Strategi', messages = []) {
  return {
    id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    updatedAt: new Date().toISOString(),
    messages
  };
}

function loadSessions() {
  let loaded = [];
  try {
    loaded = JSON.parse(localStorage.getItem(STORAGE_SESSIONS) || '[]');
    if (!Array.isArray(loaded)) loaded = [];
  } catch {
    loaded = [];
  }

  if (loaded.length === 0) {
    let legacyMessages = [];
    try {
      legacyMessages = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || '[]');
      if (!Array.isArray(legacyMessages)) legacyMessages = [];
    } catch {
      legacyMessages = [];
    }
    const first = createSession('Sesi Utama', legacyMessages);
    loaded = [first];
    localStorage.setItem(STORAGE_SESSIONS, JSON.stringify(loaded));
    localStorage.setItem(STORAGE_ACTIVE_SESSION, first.id);
  }

  return loaded;
}

let sessions = loadSessions();
let activeSessionId = localStorage.getItem(STORAGE_ACTIVE_SESSION) || sessions[0].id;
if (!sessions.some((s) => s.id === activeSessionId)) {
  activeSessionId = sessions[0].id;
  localStorage.setItem(STORAGE_ACTIVE_SESSION, activeSessionId);
}

function getActiveSession() {
  return sessions.find((s) => s.id === activeSessionId) || sessions[0];
}

function saveSessions() {
  const lightSessions = sessions.map((s) => ({
    ...s,
    messages: s.messages.map(({ attachmentMeta, previewUrl, ...rest }) => ({
      ...rest,
      attachmentName: attachmentMeta?.name || rest.attachmentName || '',
      previewUrl:
        typeof previewUrl === 'string' && previewUrl.startsWith('data:') && previewUrl.length > 250000
          ? ''
          : previewUrl || ''
    }))
  }));
  try {
    localStorage.setItem(STORAGE_SESSIONS, JSON.stringify(lightSessions));
    localStorage.setItem(STORAGE_ACTIVE_SESSION, activeSessionId);
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
}

async function hashPin(pin) {
  const data = new TextEncoder().encode(pin);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isValidPin(pin) {
  return /^\d{4,6}$/.test(pin);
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

function appendMessage(role, text, isError = false, previewUrl = '') {
  const div = document.createElement('div');
  div.className = `message ${role}${isError ? ' error' : ''}`;

  if (previewUrl) {
    const img = document.createElement('img');
    img.src = previewUrl;
    img.alt = 'Lampiran atau contoh gambar';
    img.className = 'message-thumb';
    div.appendChild(img);
  }

  const span = document.createElement('span');
  span.textContent = text;
  div.appendChild(span);

  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
  return { div, span };
}

function renderHistory() {
  const current = getActiveSession();
  chatBox.querySelectorAll('.message').forEach((el) => el.remove());

  if (!current || current.messages.length === 0) {
    appendMessage(
      'assistant',
      `Meja "${current?.title || 'Sesi'}" kosong. Ketik instruksi, tekan + untuk screenshot, atau pakai /img <deskripsi> untuk contoh gambar produk.`
    );
    return;
  }

  current.messages.forEach((m) => {
    const label = m.attachmentName ? `[Lampiran: ${m.attachmentName}]\n${m.content}` : m.content;
    appendMessage(m.role, label, false, m.previewUrl || '');
  });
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

function clearPendingAttachment() {
  pendingAttachment = null;
  attachFileInput.value = '';
  attachThumb.removeAttribute('src');
  attachName.textContent = '';
  attachPreview.classList.add('hidden');
}

attachBtn.addEventListener('click', () => {
  attachFileInput.value = '';
  attachFileInput.click();
});

removeAttachBtn.addEventListener('click', clearPendingAttachment);

attachFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      pendingAttachment = {
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        base64,
        dataUrl,
        textContent: ''
      };
      attachThumb.src = dataUrl;
      attachThumb.classList.remove('hidden');
      attachName.textContent = file.name;
      attachPreview.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  } else {
    const textContent = await file.text();
    pendingAttachment = {
      name: file.name,
      mimeType: file.type || 'text/plain',
      base64: '',
      dataUrl: '',
      textContent: textContent.slice(0, 12000)
    };
    attachThumb.classList.add('hidden');
    attachName.textContent = file.name;
    attachPreview.classList.remove('hidden');
  }
});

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

[newSessionBtn, sessionsBtn, exportBtn, importBtn].forEach((btn) => {
  btn.addEventListener('click', () => {
    menuDropdown.classList.add('hidden');
    menuBtn.setAttribute('aria-expanded', 'false');
  });
});

// Buka sesi / halaman baru
newSessionBtn.addEventListener('click', () => {
  const title = prompt('Nama sesi baru:', `Sesi ${sessions.length + 1}`);
  if (title === null) return;
  const next = createSession(title.trim() || `Sesi ${sessions.length + 1}`, []);
  sessions.unshift(next);
  activeSessionId = next.id;
  saveSessions();
  renderHistory();
});

function renderSessionsModal() {
  sessionsList.innerHTML = '';
  sessions.forEach((s) => {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px;border:1px solid rgba(212,175,55,0.28);border-radius:8px;background:#09090c;';

    const info = document.createElement('div');
    info.style.cssText = 'min-width:0;flex:1;cursor:pointer;';
    info.innerHTML = `<div style="font-size:13px;font-weight:600;color:#e8cb68;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${
      s.id === activeSessionId ? '● ' : ''
    }${s.title}</div><div style="font-size:11px;color:#9e9689;">${s.messages.length} pesan</div>`;
    info.addEventListener('click', () => {
      activeSessionId = s.id;
      saveSessions();
      renderHistory();
      sessionsModal.classList.add('hidden');
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-hapus';
    delBtn.textContent = 'Hapus';
    delBtn.disabled = sessions.length <= 1;
    delBtn.addEventListener('click', () => {
      if (sessions.length <= 1) return;
      sessions = sessions.filter((item) => item.id !== s.id);
      if (activeSessionId === s.id) {
        activeSessionId = sessions[0].id;
      }
      saveSessions();
      renderHistory();
      renderSessionsModal();
    });

    row.appendChild(info);
    row.appendChild(delBtn);
    sessionsList.appendChild(row);
  });
}

sessionsBtn.addEventListener('click', () => {
  renderSessionsModal();
  sessionsModal.classList.remove('hidden');
});

closeSessionsModalBtn.addEventListener('click', () => {
  sessionsModal.classList.add('hidden');
});

// Export JSON
exportBtn.addEventListener('click', () => {
  const current = getActiveSession();
  const savedLogo = localStorage.getItem(STORAGE_LOGO) || DEFAULT_LOGO;
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    sessionTitle: current.title,
    brandName: localStorage.getItem(STORAGE_BRAND_NAME) || DEFAULT_BRAND_NAME,
    tagline: localStorage.getItem(STORAGE_TAGLINE) || DEFAULT_TAGLINE,
    logo: savedLogo.startsWith('data:') ? DEFAULT_LOGO : savedLogo,
    apiVersion: localStorage.getItem(STORAGE_API_VERSION) || DEFAULT_API_VERSION,
    model: localStorage.getItem(STORAGE_MODEL) || DEFAULT_MODEL,
    systemPrompt: localStorage.getItem(STORAGE_SYSTEM) || '',
    messages: current.messages.map(({ previewUrl, attachmentMeta, ...rest }) => rest)
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  const a = document.createElement('a');
  a.href = url;
  a.download = `sahabat-dimas-${stamp}.json`;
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

    const title =
      (!Array.isArray(parsed) && typeof parsed?.sessionTitle === 'string' && parsed.sessionTitle.trim()) ||
      file.name.replace(/\.json$/i, '');
    const importedSession = createSession(title, imported);
    sessions.unshift(importedSession);
    activeSessionId = importedSession.id;
    saveSessions();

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

    renderHistory();
    appendMessage('assistant', `Berhasil mengimpor ${imported.length} pesan ke sesi "${title}".`);
  } catch (err) {
    appendMessage('assistant', `Import gagal: ${err.message}`, true);
  }
});

function openSettingsModalDirectly() {
  pendingLogoData = null;
  logoFileInput.value = '';
  changePinInput.value = '';
  brandNameInput.value = localStorage.getItem(STORAGE_BRAND_NAME) || DEFAULT_BRAND_NAME;
  taglineInput.value = localStorage.getItem(STORAGE_TAGLINE) || DEFAULT_TAGLINE;
  apiKeyInput.value = localStorage.getItem(STORAGE_API_KEY) || '';
  apiVersionInput.value = localStorage.getItem(STORAGE_API_VERSION) || DEFAULT_API_VERSION;
  modelInput.value = localStorage.getItem(STORAGE_MODEL) || DEFAULT_MODEL;
  systemPromptInput.value = localStorage.getItem(STORAGE_SYSTEM) || '';
  settingsModal.classList.remove('hidden');
}

settingsBtn.addEventListener('click', () => {
  const existingHash = localStorage.getItem(STORAGE_PIN_HASH);
  pinInput.value = '';
  if (!existingHash) {
    pinMode = 'setup';
    pinModalTitle.textContent = 'Buat PIN Awal';
    pinModalDesc.textContent = 'Belum ada PIN. Buat PIN 4–6 digit untuk mengunci Pengaturan & Peraturan.';
    submitPinBtn.textContent = 'Simpan & Masuk';
  } else {
    pinMode = 'verify';
    pinModalTitle.textContent = 'Verifikasi PIN';
    pinModalDesc.textContent = 'Masukkan PIN untuk membuka Pengaturan & Peraturan.';
    submitPinBtn.textContent = 'Masuk';
  }
  pinModal.classList.remove('hidden');
  pinInput.focus();
});

closePinModalBtn.addEventListener('click', () => {
  pinInput.value = '';
  pinModal.classList.add('hidden');
});

submitPinBtn.addEventListener('click', async () => {
  const pin = pinInput.value.trim();
  if (!isValidPin(pin)) {
    appendMessage('assistant', 'PIN harus 4–6 digit angka.', true);
    return;
  }

  const enteredHash = await hashPin(pin);
  if (pinMode === 'setup') {
    localStorage.setItem(STORAGE_PIN_HASH, enteredHash);
    pinInput.value = '';
    pinModal.classList.add('hidden');
    openSettingsModalDirectly();
    return;
  }

  const savedHash = localStorage.getItem(STORAGE_PIN_HASH);
  if (enteredHash !== savedHash) {
    appendMessage('assistant', 'PIN salah.', true);
    return;
  }

  pinInput.value = '';
  pinModal.classList.add('hidden');
  openSettingsModalDirectly();
});

logoFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    pendingLogoData = String(reader.result || '');
  };
  reader.readAsDataURL(file);
});

resetLogoBtn.addEventListener('click', () => {
  pendingLogoData = null;
  logoFileInput.value = '';
  localStorage.setItem(STORAGE_LOGO, DEFAULT_LOGO);
  applyBranding();
});

resetAppBtn.addEventListener('click', async () => {
  const confirmed = confirm('Reset semua data aplikasi (sesi, API key, PIN, logo, cache)?');
  if (!confirmed) return;

  localStorage.clear();
  sessionStorage.clear();
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }
  if ('serviceWorker' in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
  }
  location.reload();
});

closeModalBtn.addEventListener('click', () => {
  pendingLogoData = null;
  settingsModal.classList.add('hidden');
});

saveSettingsBtn.addEventListener('click', async () => {
  const brandName = (brandNameInput.value || DEFAULT_BRAND_NAME).trim();
  const tagline = taglineInput.value.trim();
  const key = apiKeyInput.value.trim();
  const apiVersion = apiVersionInput.value === 'v1' ? 'v1' : 'v1beta';
  const model = (modelInput.value || DEFAULT_MODEL).trim();
  const newPin = changePinInput.value.trim();
  const sys = systemPromptInput.value.trim();

  if (newPin) {
    if (!isValidPin(newPin)) {
      appendMessage('assistant', 'PIN baru harus 4–6 digit angka.', true);
      return;
    }
    localStorage.setItem(STORAGE_PIN_HASH, await hashPin(newPin));
  }

  localStorage.setItem(STORAGE_BRAND_NAME, brandName);
  localStorage.setItem(STORAGE_TAGLINE, tagline);

  if (pendingLogoData) {
    localStorage.setItem(STORAGE_LOGO, pendingLogoData);
  }

  if (key) localStorage.setItem(STORAGE_API_KEY, key);
  else localStorage.removeItem(STORAGE_API_KEY);

  localStorage.setItem(STORAGE_API_VERSION, apiVersion);
  localStorage.setItem(STORAGE_MODEL, model);
  localStorage.setItem(STORAGE_SYSTEM, sys);

  applyBranding();
  pendingLogoData = null;
  changePinInput.value = '';
  settingsModal.classList.add('hidden');
});

clearBtn.addEventListener('click', () => {
  const current = getActiveSession();
  current.messages = [];
  current.updatedAt = new Date().toISOString();
  saveSessions();
  renderHistory();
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
  const attachment = pendingAttachment;
  if (!text && !attachment) return;

  const apiKey = localStorage.getItem(STORAGE_API_KEY) || '';
  if (!apiKey) {
    appendMessage('assistant', 'API Key belum diisi. Klik "Setelan" dulu.', true);
    settingsBtn.click();
    return;
  }

  const apiVersion = localStorage.getItem(STORAGE_API_VERSION) || DEFAULT_API_VERSION;
  const model = localStorage.getItem(STORAGE_MODEL) || DEFAULT_MODEL;
  const systemPrompt = localStorage.getItem(STORAGE_SYSTEM) || '';
  const current = getActiveSession();

  // Mode generate contoh gambar produk: /img <deskripsi>
  const isImageCommand = /^\/img\s+/i.test(text);
  if (isImageCommand && !attachment) {
    const imgPrompt = text.replace(/^\/img\s+/i, '').trim();
    if (!imgPrompt) return;

    current.messages.push({ role: 'user', content: `/img ${imgPrompt}` });
    current.updatedAt = new Date().toISOString();
    saveSessions();
    renderHistory();

    promptInput.value = '';
    autoResizePrompt();
    sendBtn.disabled = true;

    const loading = appendMessage('assistant', 'Sedang membuat contoh gambar produk...');

    try {
      const imgEndpoint = `https://generativelanguage.googleapis.com/${encodeURIComponent(apiVersion)}/models/${encodeURIComponent(DEFAULT_IMAGE_MODEL)}:predict?key=${encodeURIComponent(apiKey)}`;
      const imgRes = await fetch(imgEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [{ prompt: imgPrompt }],
          parameters: { sampleCount: 1 }
        })
      });

      const imgData = await imgRes.json();
      if (!imgRes.ok) {
        throw new Error(imgData?.error?.message || `HTTP ${imgRes.status}`);
      }

      const b64 = imgData?.predictions?.[0]?.bytesBase64Encoded;
      const mime = imgData?.predictions?.[0]?.mimeType || 'image/png';
      if (!b64) {
        throw new Error('Respons tidak menyertakan data gambar.');
      }

      const dataUrl = `data:${mime};base64,${b64}`;
      loading.div.innerHTML = '';

      const img = document.createElement('img');
      img.src = dataUrl;
      img.alt = imgPrompt;
      img.className = 'message-thumb';
      loading.div.appendChild(img);

      const cap = document.createElement('span');
      cap.textContent = `Contoh produk: ${imgPrompt}`;
      loading.div.appendChild(cap);

      current.messages.push({
        role: 'assistant',
        content: `Contoh produk: ${imgPrompt}`,
        previewUrl: dataUrl
      });
      current.updatedAt = new Date().toISOString();
      saveSessions();
    } catch (err) {
      loading.div.classList.add('error');
      loading.span.textContent = `Gagal generate gambar: ${err.message}. Cek apakah API key/billing mendukung model gambar.`;
    } finally {
      sendBtn.disabled = false;
      chatBox.scrollTop = chatBox.scrollHeight;
    }
    return;
  }

  const userDisplayText = text || 'Tolong beri saran berdasarkan lampiran ini.';
  const msgEntry = {
    role: 'user',
    content: userDisplayText,
    attachmentName: attachment?.name || '',
    previewUrl: attachment?.dataUrl || '',
    attachmentMeta: attachment || null
  };

  current.messages.push(msgEntry);
  current.updatedAt = new Date().toISOString();
  saveSessions();

  if (current.messages.length === 1) {
    renderHistory();
  } else {
    appendMessage(
      'user',
      attachment ? `[Lampiran: ${attachment.name}]\n${userDisplayText}` : userDisplayText,
      false,
      attachment?.dataUrl || ''
    );
  }

  promptInput.value = '';
  autoResizePrompt();
  clearPendingAttachment();
  sendBtn.disabled = true;

  const loading = appendMessage('assistant', 'Sedang berpikir...');

  try {
    const contents = current.messages
      .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
      .map((m) => {
        const parts = [];
        if (m.role === 'user' && m.attachmentMeta?.base64) {
          parts.push({
            inlineData: {
              mimeType: m.attachmentMeta.mimeType,
              data: m.attachmentMeta.base64
            }
          });
          parts.push({ text: m.content });
        } else if (m.role === 'user' && m.attachmentMeta?.textContent) {
          parts.push({
            text: `${m.content}\n\n[Isi file ${m.attachmentMeta.name}]:\n${m.attachmentMeta.textContent}`
          });
        } else {
          parts.push({ text: m.content });
        }
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts
        };
      });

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

    loading.span.textContent = reply;
    current.messages.push({ role: 'assistant', content: reply });
    current.updatedAt = new Date().toISOString();
    saveSessions();
  } catch (err) {
    loading.div.classList.add('error');
    loading.span.textContent = `Gagal: ${err.message}`;
  } finally {
    sendBtn.disabled = false;
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});
