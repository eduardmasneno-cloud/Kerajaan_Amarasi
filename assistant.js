(() => {
  'use strict';

  const form = document.getElementById('chatForm');
  const input = document.getElementById('chatInput');
  const log = document.getElementById('chatLog');
  if (!form || !input || !log) return;

  const conversation = [];
  let busy = false;

  function add(text, who) {
    const el = document.createElement('div');
    el.className = 'chat-bubble ' + who;
    el.textContent = text;
    log.append(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  // Perintah kontrol lokal tetap dipertahankan.
  const localCommands = [
    {
      re: /\b(putar|mainkan|dengarkan|play)\b.*(dawan|amarasi)/i,
      run: () => {
        if (typeof window.amarasiPlay === 'function') window.amarasiPlay('dwn');
        return 'Baik, saya memilih rekaman Bahasa Dawan / Amarasi.';
      }
    },
    {
      re: /\b(putar|mainkan|dengarkan|play)\b/i,
      run: () => {
        if (typeof window.amarasiPlay === 'function') window.amarasiPlay('id');
        return 'Baik, saya memilih rekaman Bahasa Indonesia.';
      }
    },
    {
      re: /\b(pause|jeda|berhenti|stop)\b/i,
      run: () => {
        if (typeof window.amarasiPause === 'function') window.amarasiPause();
        return 'Pemutaran audio dijeda.';
      }
    },
    {
      re: /\b(ganti|ubah|pilih)\b.*(bahasa|dawan|indonesia)/i,
      run: question => {
        const select = document.getElementById('languageSelect');
        if (!select) return 'Kontrol pilihan bahasa tidak ditemukan pada halaman ini.';
        const useDawan = /dawan|amarasi/i.test(question);
        select.value = useDawan ? 'dwn' : 'id';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return 'Pilihan bahasa diubah ke ' + (useDawan ? 'Bahasa Dawan / Amarasi' : 'Bahasa Indonesia') + '.';
      }
    },
    {
      re: /^(buka|tampilkan|ke)\s+(materi|belajar|audio digital)/i,
      run: () => {
        if (typeof window.amarasiNavigate === 'function') window.amarasiNavigate('belajar');
        return 'Saya membuka materi Belajar Audio Digital.';
      }
    },
    {
      re: /^(buka|tampilkan|ke)\s+(cerita|budaya|amarasi)/i,
      run: () => {
        if (typeof window.amarasiNavigate === 'function') window.amarasiNavigate('cerita');
        return 'Saya membuka halaman Cerita Amarasi.';
      }
    },
    {
      re: /^(buka|tampilkan|ke)\s+(lab|virtuallab|studio)/i,
      run: () => {
        if (typeof window.amarasiNavigate === 'function') window.amarasiNavigate('virtuallab');
        return 'Saya membuka VirtualLab.';
      }
    }
  ];

  function getWebsiteContext() {
    const main = document.querySelector('main') || document.body;
    return (main.innerText || main.textContent || '')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 22000);
  }

  async function askAI(question, bubble) {
    bubble.textContent = 'Asisten AI sedang membaca materi AmarasiAudio dan menyiapkan jawaban…';

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        websiteContext: getWebsiteContext(),
        history: conversation.slice(-12)
      })
    });

    let data = {};
    try { data = await response.json(); } catch (_) { /* respons bukan JSON */ }

    if (!response.ok) {
      throw new Error(data.error || 'Asisten AI belum dapat memberikan jawaban.');
    }
    if (!data.answer) throw new Error('AI tidak mengirimkan jawaban. Silakan coba lagi.');

    bubble.textContent = data.answer;
    conversation.push({ role: 'assistant', content: data.answer });
  }

  async function send(value) {
    const question = String(value || '').trim();
    if (!question || busy) return;

    add(question, 'user');
    conversation.push({ role: 'user', content: question });

    const local = localCommands.find(item => item.re.test(question));
    if (local) {
      const answer = local.run(question);
      add(answer, 'bot');
      conversation.push({ role: 'assistant', content: answer });
      return;
    }

    const bubble = add('', 'bot');
    busy = true;
    input.disabled = true;
    const submitButton = form.querySelector('[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    try {
      await askAI(question, bubble);
    } catch (error) {
      bubble.textContent = error.message;
      console.error('AmarasiAudio AI:', error);
    } finally {
      busy = false;
      input.disabled = false;
      if (submitButton) submitButton.disabled = false;
      input.focus();
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const question = input.value;
    input.value = '';
    send(question);
  });

  document.querySelectorAll('[data-prompt]').forEach(button => {
    button.addEventListener('click', () => send(button.dataset.prompt));
  });
})();
