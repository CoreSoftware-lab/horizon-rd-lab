// ── PDF rendering ─────────────────────────────────────────────────────
  function renderPage(pageNum) {
    if (!pdfDoc) return;
    el.loadingOverlay.style.display = 'flex';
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
        el.extractedTextarea.value = currentText;
      });
    }).finally(() => {
      el.loadingOverlay.style.display = 'none';
    };
  }

  function loadPdfData(data, fileName) {
    pdfDoc = null;
    pageNum = 1;
    rotation = 0;
    el.extractedTextarea.value = '';
    el.ocrResult.textContent = '';
    el.pdfCanvas.getContext('2d').clearRect(0, 0, el.pdfCanvas.width, el.pdfCanvas.height);

    pdfjsLib.getDocument({ data: data }).promise.then((pdf) => {
      pdfDoc = pdf;
      pageCount = pdf.numPages;
      renderPage(pageNum);
      showWorkbench(fileName || 'document.pdf', pdf.numPages);
      showToast('Loaded ' + pdf.numPages + ' page' + (pdf.numPages > 1 ? 's' : ''), 'success');
    }).catch((err) => {
      console.error('PDF load error:', String(err), err && err.stack);
      showToast('Failed to load PDF: ' + String(err), 'error');
      el.loadingOverlay.style.display = 'none';  // Hide overlay on error