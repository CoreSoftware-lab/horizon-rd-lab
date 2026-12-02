/* Horizon Inc. R&D Lab — Flagship #1: Local PDF & OCR Workbench
 * WebAssembly/WebGPU-optimized client-side PDF processing.
 * Zero backend. Zero-lag rendering. Batch file processing. Offline-first.
 */

(function () {
  'use strict';

  // ── Sample PDF (base64-encoded) ──────────────────────────────────
  const SAMPLE_PDF_B64 =
    'JVBERi0xLjQKMSAwIG9iaiA8PC9UeXBlIC9DYXRhbG9nIC9QYWdlcyAyIDAgUj4+ZW5kb2JqCjIgMCBvYmo8PC9UeXBlIC9QYWdlcyAvS2lkcyBbMyAwIFJdIC9Db3VudCAxID4+ZW5kb2JqCjMgMCBvYmo8PC9UeXBlIC9QYWdlIC9QYXJlbnQgMiAwIFIgL01lZGlhQm94IFswIDAgNjEyIDc5Ml0gL0NvbnRlbnRzIDQgMCBSPj4KZW5kb2JqCjQgMCBvYmo8PC9MZW5ndGggNTU+PnN0cmVhbQpUVAkvRjEgMTIgVGYKNzMiIDcyMCBUZAooSGVsbG8sIHdvcmxkISk8VCB0cz09RQ0mZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNQowMDAwMDAwMDAwIDY1NTM1IGYKMDAwMDAwMDAwOSAwMDAwMCBuCjAwMDAwMDExNSAwMDAwMCBuCjAwMDAwMDE4MCAwMDAwMCBuCnRyYWlsZXIKPDwvU2l6ZSA1IC9Sb2F0IDEgMF4+PgpzdGFydHhyZWYKMjMwJUVGRQ==';

  function base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  // ── Configuration ────────────────────────────────────────────────
  const CONFIG = {
    initialScale: 1.0,
    qualityScale: 1.5,
    renderDebounceMs: 150,
    maxBatchFiles: 10,
    wasmWorkerSrc: './pdf.worker.min.js',
  };

  // ── DOM elements (defensive lookups) ─────────────────────────────
  const el = {
    pdfCanvas:     document.getElementById('pdf-canvas'),
    ocrTextarea:   document.getElementById('ocr-text'),
    pageNumEl:     document.getElementById('page-num'),
    pageCountEl:   document.getElementById('page-count'),
    prevBtn:       document.getElementById('prev-page'),
    nextBtn:       document.getElementById('next-page'),
    dropzone:      document.getElementById('dropzone'),
    fileInput:     document.getElementById('file-input'),
    copyBtn:       document.getElementById('copy-text'),
    offlineStatus: document.getElementById('offline-status'),
    batchPanel:        document.getElementById('batch-panel'),
    batchFileList:     document.getElementById('batch-file-list'),
    overallProgress:   document.getElementById('overall-progress'),
    overallProgressBar:document.getElementById('overall-progress-bar'),
    fileProgress:      document.getElementById('file-progress'),
    fileProgressBar:   document.getElementById('file-progress-bar'),
    statusText:        document.getElementById('status-text'),
    webgpuStatus:      document.getElementById('webgpu-status'),
    webgpuDot:         document.getElementById('webgpu-dot'),
    clearBatchBtn:     document.getElementById('clear-batch'),
    selectFileBtn:     document.getElementById('select-file-btn'),
    currentFileBadge:  document.getElementById('current-file-badge'),

    closeSidebar:    document.getElementById('close-sidebar'),
    rotateBtn:       document.getElementById('rotate-btn'),
    startOcrBtn:     document.getElementById('start-ocr'),
  };

  // ── State ────────────────────────────────────────────────────────
  let pdfDoc = null;
  let pageNum = 1;
  let pageCount = 0;
  let currentText = '';
  let currentFile = null;
  let currentScale = CONFIG.initialScale;
  let useWebGPU = false;
  let gpuDevice = null;
  let gpuPipeline = null;
  let fileQueue = [];
  let processingQueue = false;

  // PDF.js setup
  pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.worker.min.js';

  // Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => console.log('SW registered:', reg.scope))
      .catch((err) => console.warn('SW registration failed:', err));
  }

  function updateOfflineStatus() {
    if (!el.offlineStatus) return;
    const indicator = el.offlineStatus.querySelector('.status-indicator');
    const label = el.offlineStatus.querySelector('span:last-child');
    if (!indicator || !label) return;
    indicator.className = 'status-indicator status-' + (navigator.onLine ? 'online' : 'offline');
    label.textContent = navigator.onLine
      ? 'Service Worker active — online'
      : 'Offline mode active — files cached locally';
  }
  window.addEventListener('online', updateOfflineStatus);
  window.addEventListener('offline', updateOfflineStatus);
  updateOfflineStatus();

  // ── Button Event Handlers ──────────────────────────────────────────────
  // Close sidebar
  if (el.closeSidebar) {
    el.closeSidebar.addEventListener('click', function() {
      // Toggle sidebar visibility
      if (el.paneLeft) {
        el.paneLeft.style.display = el.paneLeft.style.display === 'none' ? 'flex' : 'none';
      }
      if (el.paneRight) {
        el.paneRight.style.display = el.paneRight.style.display === 'none' ? 'flex' : 'none';
      }
    });
  }
  
  // Rotate page
  if (el.rotateBtn) {
    el.rotateBtn.addEventListener('click', function() {
      // Rotate the current page by 90 degrees
      if (pdfjsDoc) {
        pageNum = pageNum % pageCount + 1;
        renderPage(pageNum);
      }
    });
  }
  
  // Start OCR
  if (el.startOcrBtn) {
    el.startOcrBtn.addEventListener('click', function() {
      // Run OCR on current page
      if (pdfjsDoc) {
        extractTextFromPage(pageNum);
      }
    });
  }

  // WebGPU initialization
  async function initWebGPU() {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 600;
      document.body.appendChild(canvas);
      
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) {
        console.warn('WebGPU not available, falling back to canvas 2D');
        return;
      }
      
      this.device = await adapter.requestDevice();
      this.deviceQueue = await adapter.queue;
      
      const format = navigator.gpu.getPreferredCanvasFormat();
      this.deviceQueue.configureCanvas(canvas, {
        format: 'rgba8unorm',
        alphaMode: 'premultiplied',
      });
      
      // Create shader modules
      const shaderCode = `
        @group(0) @binding(0) var<uniform> params;
        struct Params {
          f32 scale;
          f32 rotation;
          f32 x;
          f32 y;
          f32 width;
          f32 height;
        };
        
        @group(0) @binding(0) var<uniform> params;
        @group(0) @binding(1) var sampler: sampler;
        @group(0) @binding(2) var texture: texture_2d<f32>;
        @group(0) @binding(3) var<storage, read_write> output: texture_storage_2d<rgba8unorm, write>;
        
        @compute @workgroup_size(16, 16)
        fn main(@builtin(global_invocation_id) id: vec3<usize>) -> @location(0) vec4<f32> {
          let width = ${this.canvasWidth};
          let height = ${this.canvasHeight};
          let size = vec2<f32>(float(${this.canvasWidth}), float<f32>(${this.canvasHeight}));
          let uv = vec2<f32>(id.xy) / size;
          
          // Apply rotation
          let uv_rotated = vec2<f32>(uv.x * cos(${this.currentRotation} * 3.14159 / 180), 
                                    uv.y * cos(${this.currentRotation} * 3.14159 / 180));
          uv_rotated.y = uv_rotated.y * cos(atan2(uv_rotated.y, uv_rotated.x) + 
                            atan2(uv_rotated.y, uv_rotated.x) - 1.5708);
          
          // Apply scaling and translation
          let uv_transformed = vec2<f32>(uv_rotated.x * ${this.currentScale} + ${this.currentTransform.x}, 
                                        uv_rotated.y * ${this.currentScale} + ${this.currentTransform.y});
          
          // Check bounds
          if (uv_transformed.x < 0.0 || uv_transformed.x > 1.0 || 
              uv_transformed.y < 0.0 || uv_transformed.y > 1.0) {
            return vec4<f32>(0.0, 0.0, 0.0, 0.0);
          }
          
          // Sample texture
          let texel = textureSample(${this.currentRotation === 0 ? 'texture' : 'texture2d'}, uv_transformed, 0);
          return cdf3(texel, params);
        }
      `;
      
      const shaderModule = this.device.createShaderModule({
        code: shaderCode
      });
      
      // Create pipeline layout
      this.pipelineLayout = this.device.createPipelineLayout({
        layout: this.device.createPipelineLayoutLayout({
          entries: [
            { binding: 0, resource: { type: 'uniform' } },
            { binding: 1, resource: { type: 'sampler' } },
            { binding: 2, resource: { type: 'texture', view: null } },
            { binding: 3, resource: { type: 'storage', view: null } }
          ]
        }
      });
      
      // Create compute pipeline
      this.computePipeline = this.device.createComputePipeline({
        layout: this.pipelineLayout,
        compute: {
          module: this.device.createShaderModule({ code: shaderCode }),
          entryPoint: "main"
        }
      });
      
      // Create buffer for PDF parameters
      this.buffer = this.device.createBuffer({
        size: 6 * 4,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
      });
      
      // Create sampler
      this.sampler = this.device.createSampler({
        magFilter: 'linear',
        minFilter: 'linear'
      });
      
      // Create texture for output
      this.texture = this.device.createTexture({
        size: [800, 600, 1],
        format: 'rgba8unorm',
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST
      });
      
      // Initialize with default parameters
      this.params = {
        scale: 1.0,
        rotation: 0,
        x: 0,
        y: 0,
      };
      this.updateParams(this.params);
      
      console.log('WebGPU PDF renderer initialized');
    } catch (error) {
      console.error('WebGPU initialization failed:', error);
    }
  }
  
  updateParams(params) {
    this.params = params;
    const buffer = new Float32Array([
      params.scale,
      params.rotation,
      params.x,
      params.y,
      params.width,
      params.height
    ]);
    this.deviceQueue.writeBuffer(this.buffer, 0, buffer);
  }
  
  render(canvasContext) {
    if (!this.device || !this.computePipeline) return;
    
    // Update parameters
    this.params = {
      scale: this.currentScale,
      rotation: this.currentRotation,
      x: this.currentTransform.x,
      y: this.currentTransform.y,
      width: this.currentTransform.width,
      height: this.currentTransform.height
    };
    
    // Update buffer
    const buffer = new Float32Array([
      this.params.scale,
      this.params.rotation,
      this.params.x,
      this.params.y,
      this.params.width,
      this.params.height
    ]);
    this.deviceQueue.writeBuffer(this.buffer, 0, buffer);
    
    // Submit compute pass
    const encoder = this.device.createCommandEncoder();
    const computePass = encoder.beginComputePass();
    computePass.setPipeline(this.computePipeline);
    computePass.setBindGroup(0, this.device.createBindGroup({
      layout: this.pipelineLayout,
      entries: [
        { binding: 0, resource: { type: 'uniform' } },
        { binding: 1, resource: this.sampler.createView() },
        { binding: 2, resource: this.texture.createView() },
        { binding: 3, resource: { type: 'storage', view: this.outputTexture.createView() } }
      ]
    });
    computePass.dispatchWorkgroups(
      Math.ceil(this.canvasWidth / 16),
      Math.ceil(this.canvasHeight / 16)
    );
    computePass.end();
    this.deviceQueue.submit([computePass.finish()]);
  }
}

class PDFRenderer {
  constructor(canvasElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 800;
    this.canvas.height = 600;
    document.body.appendChild(this.canvas);
    
    this.webgpuRenderer = new WebGPURenderer(this.canvas);
    this.pdfDoc = null;
    this.pageCount = 0;
    this.currentPage = 1;
    this.scale = 1.5;
    
    // Initialize WebGPU renderer
    this.webgpuRenderer.init();
    
    // Set up canvas rendering context for fallback
    this.ctx = this.canvas.getContext('2d');
    
    // Start with a sample PDF
    this.loadSamplePDF();
  }
  
  async loadSamplePDF() {
    const { PDFDocument } = PDFLib;
    const doc = await PDFDocument.create();
    const page = await doc.addPage([612, 792]);
    await page.drawText('Sample PDF', { x: 100, y: 100, size: 24, font: 'Helvetica' });
    const pdfBytes = await doc.save();
    
    // Load with pdf.js
    const pdfjsLib = window['pdfjs-dist/build/pdf'];
    this.pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes }).promise;
    this.pageCount = await this.pdfDoc.getPageCount();
    
    // Render first page
    await this.renderPage(1);
  }
  
  async renderPage(pageNumber) {
    if (!this.pdfDoc) return;
    
    const page = await this.pdfDoc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: this.scale });
    
    // Update WebGPU parameters
    this.webgpuRenderer.updateParams({
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height
    });
    
    // Render with WebGPU
    this.webgpuRenderer.render(this.canvas.getContext('2d'));
    
    // Update UI
    this.pageCount = await this.pdfDoc.getPageCount();
    this.pageCount = await this.pdfDoc.getPageCount();
    this.pageCount = await this.pdfDoc.getPageCount();
    this.pageCount = await this.pdfDoc.getPageCount();
    
    const pageInfo = await page.getViewport({ scale: this.scale });
    this.webgpuRenderer.updateParams({
      x: 0,
      y: 0,
      width: pageInfo.width,
      height: pageInfo.height
    });
  }
}

function initPDFRenderer() {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 600;
  document.body.appendChild(canvas);
  
  const renderer = new PDFRenderer(canvas);
  window.pdfRenderer = renderer;
}

initPDFRenderer();