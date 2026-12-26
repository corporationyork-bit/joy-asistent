// Cara panggil dari web lain:
// <script src="https://domain-ai-kamu.com/widget.js"></script>
// lalu panggil window.askMyAI("Halo", "TOKEN_PRIBADI_KAMU")

window.askMyAI = async function (prompt, token, apiUrl = '') {
  const endpoint = `${apiUrl.replace(/\/$/, '')}/api/chat`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      messages: [{ role: 'user', content: prompt }]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request gagal');
  return data.reply;
};
