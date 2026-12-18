(() => {
  const filePath = 'docx/Laporan_amarasiaudio.docx';
  const status = document.getElementById('reportStatus');
  const previewPanel = document.getElementById('reportPreviewPanel');
  const frame = document.getElementById('reportFrame');
  const download = document.getElementById('reportDownload');
  const open = document.getElementById('reportOpen');
  const summary = document.getElementById('reportSummary');
  const txtButton = document.getElementById('reportDownloadTxt');
  const htmlButton = document.getElementById('reportDownloadHtml');
  const printButton = document.getElementById('reportPrint');
  if (!status || !previewPanel || !frame || !download || !open || !summary) return;

  async function checkReport() {
    try {
      const response = await fetch(filePath, { method: 'HEAD', cache: 'no-store' });
      if (!response.ok) throw new Error('Dokumen belum tersedia');
      status.textContent = 'Dokumen laporan lengkap ditemukan. Anda dapat membuka atau mengunduh file Word.';
      download.hidden = false;
      open.hidden = false;
      if (location.protocol === 'https:') {
        const publicDocUrl = new URL(filePath, location.href).href;
        frame.src = 'https://view.officeapps.live.com/op/embed.aspx?src=' + encodeURIComponent(publicDocUrl);
        previewPanel.hidden = false;
      } else {
        status.textContent += ' Pratinjau dokumen Word tersedia setelah website dipublikasikan melalui HTTPS.';
      }
    } catch (_) {
      status.textContent = 'Dokumen DOCX belum terdeteksi. Ringkasan digital tetap dapat dibaca dan diunduh; periksa folder docx untuk laporan lengkap.';
      previewPanel.hidden = true;
      download.hidden = true;
      open.hidden = true;
    }
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  txtButton?.addEventListener('click', () => {
    downloadFile('Ringkasan_AmarasiAudio.txt', summary.innerText.trim() + '\n', 'text/plain;charset=utf-8');
  });
  htmlButton?.addEventListener('click', () => {
    const safeSummary = summary.cloneNode(true);
    safeSummary.querySelectorAll('script').forEach(node => node.remove());
    const doc = '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ringkasan AmarasiAudio</title><style>body{font:16px/1.7 Arial,sans-serif;max-width:900px;margin:40px auto;padding:0 22px;color:#18332f}h1,h2,h3{line-height:1.25}li{margin:7px 0}.report-facts{display:grid;grid-template-columns:1fr 1fr;gap:12px}.report-facts article{padding:12px;border:1px solid #ccd8d3;border-radius:8px}@media(max-width:600px){.report-facts{grid-template-columns:1fr}}</style></head><body><h1>Laporan Proyek AmarasiAudio — Ringkasan Digital</h1>' + safeSummary.innerHTML + '</body></html>';
    downloadFile('Ringkasan_AmarasiAudio.html', doc, 'text/html;charset=utf-8');
  });
  printButton?.addEventListener('click', () => window.print());
  checkReport();
})();
