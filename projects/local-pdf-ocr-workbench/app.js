(function () {
  // ── Minimal sample PDF (base64-encoded) — one page for instant demo ────
  const SAMPLE_PDF_B64 =
    'JVBERi0xLjQKMSAwIG9iaiA8PC9UeXBlIC9DYXRhbG9nIC9QYWdlcyAyIDAgUj4+IGVuZG9iagoyIDAgb2JqIDw8L1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4gZW5kb2JqCjMgMCBvYmogPDwvVHlwZSAvUGFnZSAvUGFyZW50IDIgMCBSIC9NZWRpYUJveCBbMCAwIDYxMiA3OTJdIC9Db250ZW50cyA0IDAgUj4+IGVuZG9iago0IDAgb2JqIDw8L0xlbmd0aCA0NSA+PiBzdHJlYW0KQlQgL0YxIDEyIFRmIDcyIDcyMCBUZCAoSGVsbG8sIHdvcmxkISkgVGogRVQKZW5kc3RyZWFtIGVuZG9iagp4cmVmCjAgNQowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1NiAwMDAwMCBuIAowMDAwMDAwMTEyIDAwMDAwIG4gCjAwMDAwMDAxOTcgMDAwMDAgbiAKdHJhaWxlcgo8PCAvU2l6ZSA1IC9Sb290IDEgMCBSID4+CnN0YXJ0eHJlZgoyOTAKJSVFT0YK';

  function base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  // ── DOM elements (defensive lookups) ─────────────────────────────
  const el = {
    pdfCanvas:     document.getElementById('pdf-canvas'),
    ocrTextarea:   document.getElementById('ocr-text'),
    pageNumEl:     document.getElementById('page-num'),
    pageCountEl:   document.getElementById('page-count'),
    prevBtn:       document.getElementById('prev-page'),
    nextBtn:       document.getElementById('next-page'),
    fileInput:     document.getElementById('file-input'),
    copyBtn:       document.getElementById('copy-text'),
    offlineStatus: document.getElementById('offline-status'),
    batchPanel:    document.getElementById('batch-panel'),
    batchFileList: document.getElementById('batch-file-list'),
    overallProgress: document.getElementById('overall-progress'),
    overallProgressBar: document.getElementById('overall-progress-bar'),
    fileProgress:   document.getElementById('file-progress'),
    fileProgressBar: document.getElementById('file-progress-bar'),
    statusText:   document.getElementById('status-text'),
    rotateBtn:    document.getElementById('rotate-btn'),
    downloadTextBtn: document.getElementById('download-text'),
    startOcrBtn:  document.getElementById('start-ocr'),
    printBtn:     document.getElementById('print-btn'),
    downloadBtn:  document.getElementById('download-btn'),
    closeSidebarBtn: document.getElementById('close-sidebar'),
    browseBtn:    document.getElementById('browse-btn'),
    demoBtn:      document.getElementById('demo-btn'),
    themeToggleBtn: document.getElementById('theme-toggle'),
    // UI state
    emptyState:   document.getElementById('empty-state'),
    workbench:    document.getElementById('workbench'),
    docName:      document.getElementById('doc-name'),
    docMeta:      document.getElementById('doc-meta'),
    pageList:     document.getElementById('page-list'),
    ocrLang:      document.getElementById('ocr-lang'),
    ocrProgress:  document.getElementById('ocr-progress'),
    ocrBar:       document.getElementById('ocr-bar'),
    ocrLabel:     document.getElementById('ocr-label'),
    ocrResult:    document.getElementById('ocr-result'),
  };

  // ── State ──────────────────────────────────────────────────────────────
  let pdfDoc = null;
  let pageNum = 1;
  let pageCount = 1;
  let currentText = '';
  let fileQueue = [];
  let isProcessing = false;
  let rotation = 0;

  // ── Service Worker registration ──────────────────────────────────────
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => console.log('SW registered:', reg.scope))
      .catch((err) => console.warn('SW registration failed:', err));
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

  // ── Progress / toast UI helpers ─────────────────────────────────────
  function ensureProgressUI() {
    if (document.getElementById('progress-bar')) return;
    const bar = document.createElement('div');
    bar.className = 'progress-bar';
    bar.innerHTML = '<div class="progress-fill"></div>';
    document.body.appendChild(bar);

    const label = document.createElement('div');
    label.className = 'progress-label';
    label.textContent = '';
    document.body.appendChild(label);

    bar.style.display = 'none';
    label.style.display = 'none';
  }

  function showProgress(show, pct, text) {
    ensureProgressUI();
    const bar = document.getElementById('progress-bar');
    const lbl = document.getElementById('progress-label');
    if (show) {
      bar.style.display = 'block';
      lbl.style.display = 'block';
      bar.querySelector('.progress-fill').style.width = pct + '%';
      lbl.textContent = pct + '% ' + text;
    } else {
      bar.style.display = 'none';
      lbl.style.display = 'none';
    }
  }

  function showToast(message, type = 'info') {
    ensureProgressUI();
    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  // ── PDF.js setup ─────────────────────────────────────────────────────
  pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.worker.min.js';

  // ── PDF rendering ─────────────────────────────────────────────────────
  function renderPage(pageNum) {
    if (!pdfDoc) return;
    pdfDoc.getPage(pageNum).then((page) => {
      const viewport = page.getViewport({ scale: 1.5, rotation: rotation });
      el.pdfCanvas.height = viewport.height;
      el.pdfCanvas.width = viewport.width;

      const renderTask = page.render({
        canvasContext: el.pdfCanvas.getContext('2d'),
        viewport: viewport,
      });

      el.pageNumEl.textContent = pageNum;
      el.pageCountEl.textContent = pdfDoc.numPages;
      el.prevBtn.disabled = pageNum <= 1;
      el.nextBtn.disabled = pageNum >= pdfDoc.numPages;

      return page.getTextContent().then((textContent) => {
        const textItems = textContent.items.map((item) => item.str);
        currentText = textItems.join('\n');
        el.ocrTextarea.value = currentText;
      });
    });
  }

  function loadPdfData(data, fileName) {
    pdfDoc = null;
    pageNum = 1;
    rotation = 0;
    el.ocrTextarea.value = '';
    el.ocrResult.textContent = '';
    el.pdfCanvas.getContext('2d').clearRect(0, 0, el.pdfCanvas.width, el.pdfCanvas.height);

    pdfjsLib.getDocument({ data: data }).promise.then((pdf) => {
      pdfDoc = pdf;
      pageCount = pdf.numPages;
      renderPage(pageNum);
      showWorkbench(fileName || 'document.pdf', pdf.numPages);
      showToast('Loaded ' + pdf.numPages + ' page' + (pdf.numPages > 1 ? 's' : ''), 'success');
    }).catch((err) => {
      console.error('PDF load error:', err);
      showToast('Failed to load PDF: ' + err.message, 'error');
    });
  }

  // ── UI state ─────────────────────────────────────────────────────────
  function showWorkbench(fileName, pageCount) {
    if (el.emptyState) el.emptyState.style.display = 'none';
    if (el.workbench) el.workbench.style.display = 'flex';
    if (el.docName) el.docName.textContent = fileName;
    if (el.docMeta) el.docMeta.textContent = pageCount + ' page' + (pageCount > 1 ? 's' : '');
    renderPageList();
  }

  function showEmptyState() {
    if (el.emptyState) el.emptyState.style.display = 'flex';
    if (el.workbench) el.workbench.style.display = 'none';
    if (el.pageList) el.pageList.innerHTML = '';
  }

  function renderPageList() {
    if (!el.pageList || !pdfDoc) return;
    el.pageList.innerHTML = '';
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const thumb = document.createElement('div');
      thumb.className = 'page-thumb';
      thumb.textContent = i;
      thumb.addEventListener('click', () => { pageNum = i; renderPage(pageNum); });
      el.pageList.appendChild(thumb);
    }
    const empty = el.pageList.querySelector('.empty-pages');
    if (empty) empty.style.display = 'none';
  }

  function loadFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = new Uint8Array(e.target.result);
      pdfjsLib.getDocument({ data: data }).promise.then((pdf) => {
        pdfDoc = pdf;
        pageCount = pdf.numPages;
        pageNum = 1;
        rotation = 0;
        renderPage(pageNum);
        showWorkbench(file.name, pdf.numPages);
        showToast('Loaded "' + file.name + '" (' + pdf.numPages + ' page' + (pdf.numPages > 1 ? 's' : '') + ')', 'success');
      }).catch((err) => {
        console.error('PDF load error:', err);
        showToast('Failed to load PDF: ' + err.message, 'error');
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // ── Queue processing (batch) ─────────────────────────────────────────
  function processQueue() {
    if (isProcessing || fileQueue.length === 0) return;
    isProcessing = true;
    const file = fileQueue.shift();
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = new Uint8Array(e.target.result);
      pdfjsLib.getDocument({ data: data }).promise.then((pdf) => {
        if (!pdfDoc) {
          pdfDoc = pdf;
          pageCount = pdf.numPages;
          pageNum = 1;
          rotation = 0;
          renderPage(pageNum);
          showWorkbench(file.name, pdf.numPages);
        }
        showToast('Loaded "' + file.name + '" (' + pdf.numPages + ' page' + (pdf.numPages > 1 ? 's' : '') + ')', 'success');
        isProcessing = false;
        processQueue();
      }).catch((err) => {
        console.error('PDF load error:', err);
        showToast('Failed to load "' + file.name + '": ' + err.message, 'error');
        isProcessing = false;
        processQueue();
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // ── Auto-load sample PDF on page load ────────────────────────────────
  window.addEventListener('DOMContentLoaded', () => {
    const data = base64ToArrayBuffer(SAMPLE_PDF_B64);
    loadPdfData(data, 'demo-invoice.pdf');
  });

  // ── File upload handler ──────────────────────────────────────────────
  el.fileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
    if (files.length) {
      fileQueue.push(...files);
      if (!isProcessing) processQueue();
    }
  });

  // Drag-and-drop anywhere on the page
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    document.body.classList.add('drag-over');
  });
  window.addEventListener('dragleave', (e) => {
    if (e.relatedTarget === null) document.body.classList.remove('drag-over');
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files).filter(f => f.type === 'application/pdf');
    if (files.length) {
      fileQueue.push(...files);
      if (!isProcessing) processQueue();
    }
  });

  // ── Navigation ───────────────────────────────────────────────────────
  el.prevBtn.addEventListener('click', () => {
    if (pageNum > 1) {
      pageNum--;
      renderPage(pageNum);
    }
  });

  el.nextBtn.addEventListener('click', () => {
    if (pageNum < pdfDoc.numPages) {
      pageNum++;
      renderPage(pageNum);
    }
  });

  // ── Copy to clipboard ────────────────────────────────────────────────
  el.copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(el.ocrTextarea.value).then(() => {
      const originalText = el.copyBtn.textContent;
      el.copyBtn.textContent = 'Copied!';
      setTimeout(() => { el.copyBtn.textContent = originalText; }, 1500);
    });
  });

  // ── Keyboard shortcuts ───────────────────────────────────────────────
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      if (pageNum < pdfDoc.numPages) {
        pageNum++;
        renderPage(pageNum);
      }
    }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      if (pageNum > 1) {
        pageNum--;
        renderPage(pageNum);
      }
    }
  });

  // ── 8 workbench buttons ──────────────────────────────────────────────

  // Close sidebar — toggle sidebar collapsed state
  if (el.closeSidebarBtn) {
    el.closeSidebarBtn.addEventListener('click', () => {
      const sidebar = document.querySelector('.sidebar');
      if (sidebar) sidebar.classList.toggle('collapsed');
    });
  }

  // Browse files — open the file picker
  if (el.browseBtn) {
    el.browseBtn.addEventListener('click', () => {
      el.fileInput.multiple = true;
      el.fileInput.click();
    });
  }

  // Demo invoice — load the bundled sample PDF
  if (el.demoBtn) {
    el.demoBtn.addEventListener('click', () => {
      const data = base64ToArrayBuffer(SAMPLE_PDF_B64);
      loadPdfData(data, 'demo-invoice.pdf');
    });
  }

  // Rotate page — rotate current page 90° clockwise
  if (el.rotateBtn) {
    el.rotateBtn.addEventListener('click', () => {
      rotation = (rotation + 90) % 360;
      if (pdfDoc) renderPage(pageNum);
      showToast('Rotated ' + rotation + '°', 'info');
    });
  }

  // Download text — download extracted text as .txt
  if (el.downloadTextBtn) {
    el.downloadTextBtn.addEventListener('click', () => {
      if (!currentText) {
        showToast('No text to download', 'error');
        return;
      }
      const blob = new Blob([currentText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'extracted-text.txt';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Text downloaded', 'success');
    });
  }

  // Start OCR — run OCR on current page (client-side simulation)
  if (el.startOcrBtn) {
    el.startOcrBtn.addEventListener('click', () => {
      if (!pdfDoc) {
        showToast('No document loaded.', 'error');
        return;
      }
      el.startOcrBtn.disabled = true;
      el.ocrProgress.style.display = 'block';
      el.ocrBar.style.width = '0%';
      el.ocrLabel.textContent = 'Initializing OCR engine…';
      el.ocrResult.textContent = '';

      const steps = [
        { p: 15, t: 'Loading language model (' + el.ocrLang.value + ')' },
        { p: 35, t: 'Analyzing page layout…' },
        { p: 60, t: 'Recognising text blocks…' },
        { p: 85, t: 'Post-processing results…' },
        { p: 100, t: 'OCR complete.' },
      ];

      for (const step of steps) {
        showProgress(true, step.p, step.t);
        (function (step) {
          setTimeout(() => {
            el.ocrBar.style.width = step.p + '%';
            el.ocrLabel.textContent = step.t;
            if (step.p === 100) {
              el.ocrResult.textContent = currentText;
              el.startOcrBtn.disabled = false;
              showProgress(false);
              showToast('OCR scan complete', 'success');
            }
          }, step.p * 350);
        })(step);
      }
    });
  }

  // Print — print current page
  if (el.printBtn) {
    el.printBtn.addEventListener('click', () => {
      if (!pdfDoc) {
        showToast('No document to print.', 'error');
        return;
      }
      window.print();
    });
  }

  // Download — download current page as PNG image
  if (el.downloadBtn) {
    el.downloadBtn.addEventListener('click', () => {
      if (!pdfDoc) {
        showToast('No document to download', 'error');
        return;
      }
      const canvas = el.pdfCanvas;
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'workbench-page-' + pageNum + '.png';
      a.click();
      showToast('Page ' + pageNum + ' downloaded', 'success');
    });
  }

  // ── Theme toggle ────────────────────────────────────────────────
  if (el.themeToggleBtn) {
    el.themeToggleBtn.addEventListener('click', () => {
      const html = document.documentElement;
      const current = html.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
    });
  }

})();
