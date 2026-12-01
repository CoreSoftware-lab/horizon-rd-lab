(function () {
  // ── Minimal sample PDF (base64-encoded) ──────────────────────────────
  // A one-page PDF containing sample text for immediate demonstration.
  const SAMPLE_PDF_B64 =
    'JVBERi0xLjQKMSAwIG9iaiA8PC9UeXBlIC9DYXRhbG9nIC9QYWdlcyAyIDAgUj4+ZW5kb2JqCjIgMCBvYmo8PC9UeXBlIC9QYWdlcyAvS2lkcyBbMyAwIFJdIC9Db3VudCAxID4+ZW5kb2JqCjMgMCBvYmo8PC9UeXBlIC9QYWdlIC9QYXJlbnQgMiAwIFIgL01lZGlhQm94IFswIDAgNjEyIDc5Ml0gL0NvbnRlbnRzIDQgMCBSPj4KZW5kb2JqCjQgMCBvYmo8PC9MZW5ndGggNTU+PnN0cmVhbQpUVAkvRjEgMTIgVGYKNzMiIDcyMCBUZAooSGVsbG8sIHdvcmxkISk8VCB0cz09RQ0mZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNQowMDAwMDAwMDAwIDY1NTM1IGYKMDAwMDAwMDAwOSAwMDAwMCBuCjAwMDAwMDA1OCAwMDAwMCBuCjAwMDAwMDExNSAwMDAwMCBuCjAwMDAwMDE4MCAwMDAwMCBuCnRyYWlsZXIKPDwvU2l6ZSA1IC9Sb2F0IDEgMF4+PgpzdGFydHhyZWYKMjMwJUVGRQ==';

  function base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  // ── DOM elements ─────────────────────────────────────────────────────
  const pdfCanvas = document.getElementById('pdf-canvas');
  const ocrTextarea = document.getElementById('ocr-text');
  const pageNumEl = document.getElementById('page-num');
  const pageCountEl = document.getElementById('page-count');
  const prevBtn = document.getElementById('prev-page');
  const nextBtn = document.getElementById('next-page');
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');
  const copyBtn = document.getElementById('copy-text');
  const offlineStatus = document.getElementById('offline-status');

  let pdfDoc = null;
  let pageNum = 1;
  let pageCount = 1;
  let currentText = '';

  // ── Service Worker registration ──────────────────────────────────────
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        console.log('SW registered:', registration.scope);
      })
      .catch((err) => {
        console.warn('SW registration failed:', err);
      });
  }

  // ── Online/Offline status ────────────────────────────────────────────
  function updateOfflineStatus() {
    const indicator = document.querySelector('#offline-status .status-indicator');
    const label = document.querySelector('#offline-status span:last-child');
    if (!indicator || !label) return;
    indicator.className = 'status-indicator status-' + (navigator.onLine ? 'online' : 'offline');
    label.textContent = navigator.onLine ? 'Service Worker active' : 'Offline mode active — files stored locally';
  }
  window.addEventListener('online', updateOfflineStatus);
  window.addEventListener('offline', updateOfflineStatus);
  updateOfflineStatus();

  // ── PDF.js setup ─────────────────────────────────────────────────────
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  function renderPage(pageNum) {
    pdfDoc.getPage(pageNum).then((page) => {
      const viewport = page.getViewport({ scale: 1.5 });
      pdfCanvas.height = viewport.height;
      pdfCanvas.width = viewport.width;

      const renderTask = page.render({
        canvasContext: pdfCanvas.getContext('2d'),
        viewport: viewport,
      });

      pageNumEl.textContent = pageNum;
      pageCountEl.textContent = pdfDoc.numPages;
      prevBtn.disabled = pageNum <= 1;
      nextBtn.disabled = pageNum >= pdfDoc.numPages;

      return page.getTextContent().then((textContent) => {
        const textItems = textContent.items.map((item) => item.str);
        currentText = textItems.join('\n');
        ocrTextarea.value = currentText;
      });
    });
  }

  function loadPdfData(data) {
    pdfDoc = null;
    pageNum = 1;
    ocrTextarea.value = '';
    pdfCanvas.getContext('2d').clearRect(0, 0, pdfCanvas.width, pdfCanvas.height);

    pdfjsLib.getDocument({ data: data }).promise.then((pdf) => {
      pdfDoc = pdf;
      pageCount = pdf.numPages;
      renderPage(pageNum);
    }).catch((err) => {
      console.error('PDF load error:', err);
      alert('Failed to load PDF: ' + err.message);
    });
  }

  // ── Auto-load sample PDF on page load ────────────────────────────────
  window.addEventListener('DOMContentLoaded', () => {
    const data = base64ToArrayBuffer(SAMPLE_PDF_B64);
    loadPdfData(data);
  });

  // ── File upload handler ──────────────────────────────────────────────
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('drag-over');
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('drag-over');
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.type === 'application/pdf') {
      loadFile(file);
    }
  });
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) loadFile(file);
  });

  function loadFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = new Uint8Array(e.target.result);
      pdfDoc = null;
      pageNum = 1;
      pdfjsLib.getDocument({ data: data }).promise.then((pdf) => {
        pdfDoc = pdf;
        pageCount = pdf.numPages;
        renderPage(pageNum);
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // ── Navigation ───────────────────────────────────────────────────────
  prevBtn.addEventListener('click', () => {
    if (pageNum > 1) {
      pageNum--;
      renderPage(pageNum);
    }
  });

  nextBtn.addEventListener('click', () => {
    if (pageNum < pdfDoc.numPages) {
      pageNum++;
      renderPage(pageNum);
    }
  });

  // ── Copy to clipboard ────────────────────────────────────────────────
  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(ocrTextarea.value).then(() => {
      const originalText = copyBtn.textContent;
      copyBtn.textContent = 'Copied!';
      setTimeout(() => { copyBtn.textContent = originalText; }, 1500);
    });
  });

})();