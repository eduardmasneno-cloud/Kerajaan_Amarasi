(() => {
    const pages = [...document.querySelectorAll('.page')], links = [...document.querySelectorAll('.nav-link')], nav = document.getElementById('primaryNav'), toggle = document.getElementById('menuToggle');
    function navigate(name) {
        const key = pages.some(p => p.id === 'page-' + name) ? name : 'beranda';
        pages.forEach(p => p.classList.toggle('active', p.id === 'page-' + key));
        links.forEach(a => a.classList.toggle('active', a.dataset.page === key));
        const active = pages.find(p => p.id === 'page-' + key);
        document.title = (active?.dataset.title || 'Beranda') + ' — AmarasiAudio';
        document.querySelectorAll('.page-breadcrumb').forEach(x => x.remove());
        if (key !== 'beranda' && active) {
            const crumb = document.createElement('div');
            crumb.className = 'page-breadcrumb';
            crumb.innerHTML = '<a href="#beranda">Beranda</a><span>›</span><b></b>';
            crumb.querySelector('b').textContent = active.dataset.title || key;
            const hero = active.querySelector('.page-hero');
            if (hero)
                hero.insertAdjacentElement('afterend', crumb);
        }
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        document.dispatchEvent(new CustomEvent('amarasi:navigate', { detail: { page: key } }));
    }
    document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
        const key = a.getAttribute('href').slice(1);
        if (pages.some(p => p.id === 'page-' + key)) {
            e.preventDefault();
            history.replaceState(null, '', '#' + key);
            navigate(key);
        }
    }));
    toggle.addEventListener('click', () => { const open = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); });
    document.getElementById('year').textContent = new Date().getFullYear();
    const toast = document.getElementById('toast');
    let toastTimer;
    window.showToast = (msg) => { toast.textContent = msg; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 3000); };
    // Generative UI: adapt reading density and network-saving preference.
    const saved = localStorage.getItem('amarasi-reading') || 'comfortable';
    document.documentElement.dataset.reading = saved;
    const reading = document.createElement('button');
    reading.className = 'text-btn';
    reading.textContent = saved === 'comfortable' ? 'Mode baca: nyaman' : 'Mode baca: ringkas';
    reading.setAttribute('aria-pressed', String(saved === 'compact'));
    document.querySelector('.footer-inner').append(reading);
    reading.addEventListener('click', () => { const compact = document.documentElement.dataset.reading !== 'compact'; document.documentElement.dataset.reading = compact ? 'compact' : 'comfortable'; localStorage.setItem('amarasi-reading', compact ? 'compact' : 'comfortable'); reading.textContent = compact ? 'Mode baca: ringkas' : 'Mode baca: nyaman'; reading.setAttribute('aria-pressed', String(compact)); showToast('Tampilan baca diperbarui.'); });
    let installPrompt;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; const b = document.getElementById('installBtn'); b.hidden = false; b.addEventListener('click', async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; b.hidden = true; }); });
    if ('serviceWorker' in navigator && location.protocol.startsWith('http'))
        window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => showToast('Mode offline belum dapat diaktifkan di lingkungan ini.')));
    const network = document.getElementById('networkPill');
    function setNetwork() { const online = navigator.onLine; network.textContent = online ? '● Online' : '● Offline'; network.style.color = online ? '#4c7a5c' : '#a05e37'; document.documentElement.dataset.connection = online ? 'online' : 'offline'; }
    window.addEventListener('online', setNetwork);
    window.addEventListener('offline', setNetwork);
    setNetwork();
    window.amarasiNavigate = navigate;
})();



// Pratinjau gambar untuk tombol "Lihat Gambar" pada materi dan cerita Amarasi.
(() => {
  const dialog = document.getElementById('imageViewer');
  const photo = document.getElementById('imageViewerPhoto');
  const caption = document.getElementById('imageViewerCaption');
  const close = document.getElementById('imageViewerClose');
  if (!dialog || !photo || !caption || !close) return;
  document.querySelectorAll('[data-image-viewer]').forEach(button => {
    button.addEventListener('click', () => {
      photo.src = button.dataset.imageViewer;
      photo.alt = button.dataset.imageAlt || 'Gambar AmarasiAudio';
      caption.textContent = photo.alt;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else window.open(photo.src, '_blank', 'noopener');
    });
  });
  const closeDialog = () => { if (dialog.open) dialog.close(); };
  close.addEventListener('click', closeDialog);
  dialog.addEventListener('click', event => { if (event.target === dialog) closeDialog(); });
  dialog.addEventListener('close', () => { photo.removeAttribute('src'); });
})();
