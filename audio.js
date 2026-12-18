(() => {
    'use strict';
    const audio = document.getElementById('mainAudio');
    const lang = document.getElementById('languageSelect');
    const track = document.getElementById('audioTrack');
    const title = document.getElementById('trackTitle');
    const desc = document.getElementById('trackDesc');
    const status = document.getElementById('audioStatus');
    const transcript = document.getElementById('transcriptBox');
    const langBadge = document.getElementById('transcriptLang');
    if (!audio || !lang || !track)
        return;
    const files = {
        id: { src: 'assets/audio/cerita_amarasi_indonesia.mp3', vtt: 'assets/vtt/cerita-asal-usul-amarasi-indonesia.vtt', title: 'Cerita Amarasi — Bahasa Indonesia', desc: 'Rekaman narasi dalam Bahasa Indonesia.', label: 'ID', srclang: 'id' },
        dwn: { src: 'assets/audio/cerita_amarasi_dawan.mp3', vtt: 'assets/vtt/cerita-asal-usul-amarasi.vtt', title: 'Cerita Amarasi — Bahasa Dawan / Amarasi', desc: 'Rekaman narasi dalam Bahasa Dawan / Amarasi.', label: 'DA', srclang: 'id' }
    };
    const volume = document.getElementById('volume'), pan = document.getElementById('pan'), speed = document.getElementById('speed');
    function setStatus(message) {
        if (status)
            status.textContent = message;
    }
    

// PEMUTAR AUDIO DAN SISTEM TRANSKRIP WEBVTT
// Transkrip ditampilkan berdasarkan waktu pemutaran audio.

let transcriptLoadId = 0;
let transcriptCues = [];

// Mengubah format waktu VTT menjadi detik.
function parseVttTime(value) {
    const parts = value.trim().split(':');
    let seconds = 0;

    if (parts.length === 3) {
        seconds =
            Number(parts[0]) * 3600 +
            Number(parts[1]) * 60 +
            Number(parts[2]);
    } else if (parts.length === 2) {
        seconds =
            Number(parts[0]) * 60 +
            Number(parts[1]);
    }

    return Number.isFinite(seconds) ? seconds : NaN;
}

// Membaca dan memisahkan setiap cue dalam file VTT.
function parseWebVtt(source) {
    const normalized = source
        .replace(/^\uFEFF/, '')
        .replace(/\r\n?/g, '\n');

    const blocks = normalized.split(/\n\s*\n/);
    const cues = [];

    for (const block of blocks) {
        const lines = block
            .split('\n')
            .map(line => line.trim())
            .filter(Boolean);

        if (!lines.length) continue;
        if (lines[0].startsWith('WEBVTT')) continue;
        if (lines[0].startsWith('NOTE')) continue;

        const timingIndex = lines.findIndex(
            line => line.includes('-->')
        );

        if (timingIndex < 0) continue;

        const timing = lines[timingIndex].split('-->');

        if (timing.length !== 2) continue;

        const start = parseVttTime(timing[0]);
        const end = parseVttTime(
            timing[1].trim().split(/\s+/)[0]
        );

        const textContent = lines
            .slice(timingIndex + 1)
            .join('\n');

        if (
            Number.isFinite(start) &&
            Number.isFinite(end) &&
            end > start &&
            textContent
        ) {
            cues.push({
                start,
                end,
                text: textContent
            });
        }
    }

    return cues.sort((a, b) => a.start - b.start);
}

// Menampilkan teks sesuai posisi waktu audio.
function renderTranscript() {
    if (!transcript || !transcriptCues.length) return;

    const currentTime = audio.currentTime || 0;

    const activeCues = transcriptCues.filter(cue =>
        currentTime >= cue.start &&
        currentTime < cue.end
    );

    if (activeCues.length) {
        transcript.textContent = activeCues
            .map(cue => cue.text)
            .join('\n');
    } else if (currentTime < transcriptCues[0].start) {
        transcript.innerHTML =
            '<p class="placeholder-note">Transkrip akan muncul mengikuti waktu rekaman.</p>';
    } else {
        transcript.textContent = '';
    }
}

// Memperbarui transkrip ketika audio berjalan atau digeser.
audio.addEventListener('timeupdate', renderTranscript);
audio.addEventListener('seeked', renderTranscript);
audio.addEventListener('loadedmetadata', renderTranscript);

// Memuat file VTT.
async function loadTranscript(file) {
    const loadId = ++transcriptLoadId;

    transcriptCues = [];

    if (langBadge) {
        langBadge.textContent = file.label;
    }

    if (transcript) {
        transcript.innerHTML =
            '<p class="placeholder-note">Memuat transkrip…</p>';
    }

    try {
        const response = await fetch(file.vtt, {
            cache: 'no-store'
        });

        if (!response.ok) {
            throw new Error('HTTP ' + response.status);
        }

        const source = await response.text();

        // Abaikan hasil bahasa lama jika pengguna sudah mengganti bahasa.
        if (loadId !== transcriptLoadId) return;

        if (!source.trim().startsWith('WEBVTT')) {
            throw new Error('Format WEBVTT tidak valid.');
        }

        transcriptCues = parseWebVtt(source);

        if (!transcriptCues.length) {
            throw new Error('Tidak ditemukan teks transkrip.');
        }

        renderTranscript();

        if (
            transcript &&
            !transcript.textContent.trim()
        ) {
            transcript.innerHTML =
                '<p class="placeholder-note">Transkrip siap. Tekan Play untuk mengikuti teks.</p>';
        }

        console.log(
            'Transkrip berhasil dimuat:',
            file.vtt,
            transcriptCues.length,
            'cue'
        );

    } catch (error) {
        if (loadId !== transcriptLoadId) return;

        console.error('Kesalahan transkrip:', error);

        if (transcript) {
            transcript.textContent =
                'Transkrip gagal dimuat: ' + error.message;
        }
    }
}


    function chooseLanguage(key, restorePlayback = false) {
        const file = files[key] || files.id;
        const wasPlaying = restorePlayback && !audio.paused;
        const oldTime = audio.currentTime || 0;
        audio.pause();
        audio.src = file.src;
        audio.load();
        if (title)
            title.textContent = file.title;
        if (desc)
            desc.textContent = file.desc;
        loadTranscript(file);
        setStatus('Memuat ' + file.title + '…');
        audio.addEventListener('loadedmetadata', function restore() {
            if (oldTime > 0 && Number.isFinite(audio.duration))
                audio.currentTime = Math.min(oldTime, audio.duration);
            if (wasPlaying)
                audio.play().catch(() => setStatus('Tekan tombol putar untuk melanjutkan audio.'));
        }, { once: true });
    }
    lang.addEventListener('change', () => chooseLanguage(lang.value, true));
    audio.addEventListener('play', () => setStatus('Sedang memulai pemutaran…'));
    audio.addEventListener('playing', () => setStatus('Sedang diputar'));
    audio.addEventListener('waiting', () => setStatus('Memuat data audio…'));
    audio.addEventListener('pause', () => {
        if (!audio.ended)
            setStatus('Audio dijeda');
    });
    audio.addEventListener('ended', () => setStatus('Rekaman selesai'));
    audio.addEventListener('error', () => { const code = audio.error ? audio.error.code : 0; const details = { 1: 'Pemutaran dibatalkan.', 2: 'Terjadi kesalahan jaringan saat membaca MP3.', 3: 'Format atau data MP3 tidak dapat dibaca.', 4: 'File MP3 tidak ditemukan atau formatnya tidak didukung.' }; setStatus((details[code] || 'Audio gagal dimuat.') + ' Periksa nama file dan folder assets/audio/.'); });
    if (volume) {
        const applyVolume = () => {
            audio.volume = Math.max(0, Math.min(1, Number(volume.value) / 100));
            const out = document.getElementById('volumeValue');
            if (out)
                out.textContent = volume.value + '%';
        };
        volume.addEventListener('input', applyVolume);
        applyVolume();
    }
    else {
        audio.volume = 1;
    }
    if (speed) {
        speed.addEventListener('input', () => {
            audio.playbackRate = Number(speed.value);
            const out = document.getElementById('speedValue');
            if (out)
                out.textContent = Number(speed.value).toFixed(2) + '×';
        });
        audio.playbackRate = Number(speed.value || 1);
    }
    if (pan) {
        pan.disabled = true;
        const out = document.getElementById('panValue');
        if (out)
            out.textContent = 'Tidak digunakan';
    }
    const spatialBtn = document.getElementById('spatialBtn');
    if (spatialBtn) {
        spatialBtn.textContent = '◉ Audio spasial: nonaktif';
        spatialBtn.setAttribute('aria-pressed', 'false');
        spatialBtn.addEventListener('click', () => setStatus('Audio spasial dinonaktifkan agar pemutaran rekaman tetap stabil.'));
    }
    const quality = document.getElementById('qualitySelect');
    if (quality)
        quality.addEventListener('change', e => { const v = e.target.value; audio.playbackRate = v === 'economy' ? .95 : v === 'clear' ? 1.05 : 1; const out = e.target.options[e.target.selectedIndex].text; setStatus('Preset pemutaran ' + out + ' diterapkan.'); });
    window.amarasiPlay = (language) => {
        if (language && files[language] && lang.value !== language) {
            lang.value = language;
            chooseLanguage(language, false);
            audio.addEventListener('loadedmetadata', () => audio.play().catch(() => setStatus('Tekan tombol putar untuk memulai audio.')), { once: true });
            return;
        }
        audio.play().catch(error => { console.warn('Gagal memutar audio:', error); setStatus('Audio belum dapat diputar. Periksa file MP3 dan izin pemutaran browser.'); });
    };
    window.amarasiPause = () => audio.pause();
    audio.src = files[lang.value] ? files[lang.value].src : files.id.src;
    audio.load();
    loadTranscript(files[lang.value] || files.id);
    const canvas = document.getElementById('sampleCanvas'), slider = document.getElementById('sampleRate');
    if (canvas && slider) {
        const ctx = canvas.getContext('2d');
        function draw() {
            const w = canvas.width, h = canvas.height, rate = Number(slider.value);
            ctx.clearRect(0, 0, w, h);
            ctx.strokeStyle = '#dce2d7';
            ctx.lineWidth = 1;
            for (let y = 30; y < h; y += 40) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }
            ctx.strokeStyle = '#bd8a4a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let x = 0; x <= w; x++) {
                const y = h / 2 - Math.sin(x / w * Math.PI * 5) * 75;
                x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.fillStyle = '#24594c';
            const n = rate * 3;
            for (let i = 0; i <= n; i++) {
                const x = i * w / n, y = h / 2 - Math.sin(x / w * Math.PI * 5) * 75;
                ctx.beginPath();
                ctx.arc(x, y, 5, 0, Math.PI * 2);
                ctx.fill();
            }
            const rateValue = document.getElementById('sampleRateValue'), explanation = document.getElementById('sampleExplanation');
            if (rateValue)
                rateValue.textContent = rate;
            if (explanation)
                explanation.textContent = 'Pada simulasi ini, ' + n + ' titik sampel ditampilkan pada rentang grafik. Ini ilustrasi konsep, bukan pengukuran audio nyata.';
        }
        slider.addEventListener('input', draw);
        draw();
    }
})();

