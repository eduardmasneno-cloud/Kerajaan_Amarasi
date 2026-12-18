(() => {
    const $ = id => document.getElementById(id);
    if (!$('synthStart'))
        return;
    let ctx = null, osc = null, gain = null, pan = null, filter = null, analyser = null, raf = 0;
    const ensure = () => {
        if (ctx)
            return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) {
            $('synthStatus').textContent = 'Web Audio tidak didukung';
            return;
        }
        ctx = new AC();
        osc = ctx.createOscillator();
        gain = ctx.createGain();
        pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        filter = ctx.createBiquadFilter();
        analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        osc.type = $('waveType').value;
        osc.frequency.value = +$('freqControl').value;
        gain.gain.value = 0;
        filter.type = $('filterType').value;
        filter.frequency.value = +$('cutoffControl').value;
        filter.Q.value = +$('qControl').value;
        osc.connect(filter);
        filter.connect(gain);
        if (pan) {
            gain.connect(pan);
            pan.connect(analyser);
        }
        else
            gain.connect(analyser);
        analyser.connect(ctx.destination);
        osc.start();
        draw();
    };
    const note = f => { const n = Math.round(69 + 12 * Math.log2(f / 440)); return ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1); };
    const setGain = () => {
        if (gain && ctx)
            gain.gain.setTargetAtTime(+$('synthVol').value / 100 * .35, ctx.currentTime, .025);
    };
    const start = async (f) => {
        ensure();
        if (!ctx)
            return;
        await ctx.resume();
        if (f) {
            $('freqControl').value = f;
            syncFreq();
        }
        setGain();
        $('synthStatus').textContent = 'Suara aktif';
    };
    const stop = () => {
        if (gain && ctx) {
            gain.gain.setTargetAtTime(0, ctx.currentTime, .03);
            $('synthStatus').textContent = 'Suara dihentikan';
        }
    };
    const syncFreq = () => {
        const f = +$('freqControl').value;
        $('freqValue').textContent = f + ' Hz';
        $('freqReadout').textContent = f + ' Hz';
        $('noteReadout').textContent = note(f);
        if (osc && ctx)
            osc.frequency.setTargetAtTime(f, ctx.currentTime, .02);
    };
    $('synthStart').addEventListener('click', () => start());
    $('synthStop').addEventListener('click', stop);
    $('synthTest').addEventListener('click', () => start(440));
    $('freqControl').addEventListener('input', syncFreq);
    $('waveType').addEventListener('change', e => {
        if (osc)
            osc.type = e.target.value;
    });
    $('synthVol').addEventListener('input', () => {
        $('synthVolValue').textContent = $('synthVol').value + '%';
        if (gain && ctx)
            setGain();
    });
    $('synthPan').addEventListener('input', e => {
        const v = +e.target.value;
        const label = v === 0 ? 'Tengah' : v < 0 ? 'Kiri ' + Math.round(-v * 100) + '%' : 'Kanan ' + Math.round(v * 100) + '%';
        $('synthPanValue').textContent = label;
        $('panReadout').textContent = label;
        if (pan && ctx)
            pan.pan.setTargetAtTime(v, ctx.currentTime, .03);
    });
    $('filterType').addEventListener('change', e => {
        if (filter)
            filter.type = e.target.value;
    });
    $('cutoffControl').addEventListener('input', e => {
        $('cutoffValue').textContent = e.target.value + ' Hz';
        if (filter && ctx)
            filter.frequency.setTargetAtTime(+e.target.value, ctx.currentTime, .03);
    });
    $('qControl').addEventListener('input', e => {
        $('qValue').textContent = (+e.target.value).toFixed(1);
        if (filter && ctx)
            filter.Q.setTargetAtTime(+e.target.value, ctx.currentTime, .03);
    });
    $('filterReset').addEventListener('click', () => {
        $('filterType').value = 'allpass';
        $('cutoffControl').value = 2000;
        $('qControl').value = .7;
        $('cutoffValue').textContent = '2000 Hz';
        $('qValue').textContent = '0.7';
        if (filter) {
            filter.type = 'allpass';
            filter.frequency.value = 2000;
            filter.Q.value = .7;
        }
    });
    function draw() {
        const wave = $('waveLive'), spec = $('spectrumLive');
        if (!wave || !spec)
            return;
        const wctx = wave.getContext('2d'), sctx = spec.getContext('2d');
        const loop = () => {
            raf = requestAnimationFrame(loop);
            const w = wave.width, h = wave.height;
            wctx.clearRect(0, 0, w, h);
            wctx.strokeStyle = '#dce4d9';
            wctx.lineWidth = 1;
            wctx.beginPath();
            wctx.moveTo(0, h / 2);
            wctx.lineTo(w, h / 2);
            wctx.stroke();
            if (analyser && gain && ctx) {
                const arr = new Uint8Array(analyser.fftSize);
                analyser.getByteTimeDomainData(arr);
                wctx.strokeStyle = '#276354';
                wctx.lineWidth = 3;
                wctx.beginPath();
                arr.forEach((v, i) => { const x = i / (arr.length - 1) * w, y = v / 255 * h; x === 0 ? wctx.moveTo(x, y) : wctx.lineTo(x, y); });
                wctx.stroke();
                const bins = new Uint8Array(analyser.frequencyBinCount);
                analyser.getByteFrequencyData(bins);
                sctx.clearRect(0, 0, spec.width, spec.height);
                const bar = spec.width / bins.length * 2;
                for (let i = 0; i < bins.length / 2; i++) {
                    const x = i * bar, hh = bins[i] / 255 * spec.height;
                    sctx.fillStyle = '#477c6b';
                    sctx.fillRect(x, spec.height - hh, Math.max(1, bar - 1), hh);
                }
            }
            else {
                wctx.strokeStyle = '#a8b7a8';
                wctx.beginPath();
                for (let x = 0; x < w; x++) {
                    const y = h / 2 - Math.sin(x / w * Math.PI * 4) * 35;
                    x ? wctx.lineTo(x, y) : wctx.moveTo(x, y);
                }
                wctx.stroke();
                sctx.clearRect(0, 0, spec.width, spec.height);
            }
        };
        loop();
    }
    const rates = $('labRate'), bits = $('labBits'), canvas = $('labSamplingCanvas');
    function sampling() {
        if (!canvas)
            return;
        const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height, r = +rates.value, b = +bits.value, n = r * 2, levels = 2 ** b;
        c.clearRect(0, 0, w, h);
        c.strokeStyle = '#e1e6dc';
        for (let y = 20; y < h; y += 38) {
            c.beginPath();
            c.moveTo(0, y);
            c.lineTo(w, y);
            c.stroke();
        }
        const amp = h * .34, mid = h / 2;
        const quant = y => Math.round(y * (levels - 1)) / (levels - 1);
        c.strokeStyle = '#b9854d';
        c.lineWidth = 2.5;
        c.beginPath();
        for (let x = 0; x < w; x++) {
            const y = mid - Math.sin(x / w * Math.PI * 4) * amp;
            x ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.stroke();
        c.strokeStyle = '#2b6657';
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i <= n; i++) {
            const x = i / n * w, raw = (mid - Math.sin(x / w * Math.PI * 4) * amp) / h, q = quant(raw), y = q * h;
            i ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.stroke();
        c.fillStyle = '#2b6657';
        for (let i = 0; i <= n; i++) {
            const x = i / n * w, raw = (mid - Math.sin(x / w * Math.PI * 4) * amp) / h, y = quant(raw) * h;
            c.beginPath();
            c.arc(x, y, 4.5, 0, Math.PI * 2);
            c.fill();
        }
        $('labRateValue').textContent = r + ' kHz';
        $('labBitsValue').textContent = b + ' bit';
        $('labSampleExplain').textContent = `Simulasi menampilkan ${n + 1} titik pada jendela grafik dan ${levels.toLocaleString('id-ID')} level kuantisasi (${b} bit).`;
    }
    rates.addEventListener('input', sampling);
    bits.addEventListener('input', sampling);
    sampling();
    const calc = () => { const mins = Math.max(.1, +$('calcMinutes').value || .1), rate = +$('calcRate').value, bit = +$('calcBits').value, ch = +$('calcChannels').value, bytes = mins * 60 * rate * bit * ch / 8; $('fileSizeResult').textContent = (bytes / 1e6).toFixed(2) + ' MB'; $('fileSizeDetail').textContent = rate.toLocaleString('id-ID') + ' sampel/detik • ' + bit + ' bit • ' + ch + ' kanal'; };
    ['calcMinutes', 'calcRate', 'calcBits', 'calcChannels'].forEach(id => $(id).addEventListener('input', calc));
    calc();
    document.querySelectorAll('[data-tone]').forEach(b => b.addEventListener('click', () => start(+b.dataset.tone)));
    const texts = { sampling: 'Sampling adalah proses mengambil nilai amplitudo sinyal analog pada interval waktu yang teratur. Sample rate menunjukkan banyaknya sampel setiap detik. Contohnya, 44.100 hertz berarti empat puluh empat ribu seratus sampel setiap detik.', kuantisasi: 'Kuantisasi adalah proses membulatkan nilai amplitudo sampel ke tingkat nilai digital tertentu. Bit depth menentukan jumlah tingkat. Semakin tinggi bit depth, semakin halus rentang nilai amplitudo yang dapat direpresentasikan.', frekuensi: 'Frekuensi adalah jumlah getaran gelombang setiap detik dan diukur dalam hertz. Frekuensi berkaitan dengan tinggi rendah nada. Amplitudo berkaitan dengan besar kecilnya sinyal dan persepsi keras lembut suara.', stereo: 'Audio mono menggunakan satu kanal suara. Audio stereo menggunakan dua kanal, kiri dan kanan, sehingga dapat memberi kesan ruang dan posisi sumber suara.', kompresi: 'Kompresi audio mengurangi jumlah data yang diperlukan untuk menyimpan atau mengirim suara. Lossless mempertahankan data asli, sedangkan lossy membuang sebagian informasi berdasarkan model persepsi pendengaran.' };
    $('speakTopic').addEventListener('click', () => {
        if (!('speechSynthesis' in window)) {
            $('speechStatus').textContent = 'Text-to-speech tidak didukung browser ini.';
            return;
        }
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(texts[$('voiceTopic').value]);
        u.lang = 'id-ID';
        u.rate = .92;
        u.onstart = () => $('speechStatus').textContent = 'Sedang membacakan materi…';
        u.onend = () => $('speechStatus').textContent = 'Penjelasan selesai.';
        speechSynthesis.speak(u);
    });
    $('stopSpeech').addEventListener('click', () => {
        if ('speechSynthesis' in window)
            speechSynthesis.cancel();
        $('speechStatus').textContent = 'Suara dihentikan.';
    });
    document.addEventListener('amarasi:navigate', e => {
        if (e.detail?.page !== 'virtuallab') {
            stop();
            if ('speechSynthesis' in window)
                speechSynthesis.cancel();
        }
    });
    window.addEventListener('pagehide', () => {
        stop();
        if (raf)
            cancelAnimationFrame(raf);
        if (ctx)
            ctx.close();
    });
    syncFreq();
})();

