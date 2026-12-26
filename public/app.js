const STORAGE_HISTORY = 'private_ai_history_v1';
const STORAGE_TOKEN = 'private_ai_token_v1';
const STORAGE_SYSTEM = 'private_ai_system_v1';

const chatBox = document.getElementById('chatBox');
const chatForm = document.getElementById('chatForm');
const promptInput = document.getElementById('promptInput');
const sendBtn = document.getElementById('sendBtn');
const clearBtn = document.getElementById('clearBtn');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const tokenInput = document.getElementById('tokenInput');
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
  messages.forEach(m => appendMessage(m.role, m.content));
}

renderHistory();

// Registrasi Service Worker PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('SW gagal register:', err);
    });
  });
}

// Modal Pengaturan
settingsBtn.addEventListener('click', () => {
  tokenInput.value = localStorage.getItem(STORAGE_TOKEN) || '';
  systemPromptInput.value = localStorage.getItem(STORAGE_SYSTEM) || '';
  settingsModal.classList.remove('hidden');
});

closeModalBtn.addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

saveSettingsBtn.addEventListener('click', () => {
  localStorage.setItem(STORAGE_TOKEN, tokenInput.value.trim());
  localStorage.setItem(STORAGE_SYSTEM, systemPromptInput.value.trim());
  settingsModal.classList.add('hidden');
});

clearBtn.addEventListener('click', () => {
  messages = [];
  localStorage.removeItem(STORAGE_HISTORY);
  chatBox.innerHTML = '';
  appendMessage('assistant', 'Riwayat chat sudah dibersihkan.');
});

// Kirim pesan dengan Enter (Shift+Enter untuk baris baru)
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

  const token = localStorage.getItem(STORAGE_TOKEN) || '';
  if (!token) {
    appendMessage('assistant', 'Token akses belum diisi. Klik "Token & Pengaturan" terlebih dahulu.', true);
    settingsBtn.click();
    return;
  }

  messages.push({ role: 'user', content: text });
  localStorage.setItem(STORAGE_HISTORY, JSON.stringify(messages));
  appendMessage('user', text);
  promptInput.value = '';
  sendBtn.disabled = true;

  const loadingEl = appendMessage('assistant', 'Sedang berpikir...');

  try {
    const systemPrompt = localStorage.getItem(STORAGE_SYSTEM) || '';
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ messages, systemPrompt })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    loadingEl.textContent = data.reply;
    messages.push({ role: 'assistant', content: data.reply });
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(messages));
  } catch (err) {
    loadingEl.classList.add('error');
    loadingEl.textContent = `Gagal: ${err.message}`;
  } finally {
    sendBtn.disabled = false;
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});
