/**
 * WebGPU PDF Renderer - GPU-accelerated PDF rendering using WebGPU compute shaders
 * Replaces pdf.js canvas 2D rendering with GPU-accelerated WebGPU compute shaders
 */

class WebGPURenderer {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.device = null;
    this.deviceQueue = null;
    this.pipeline = null;
    this.bindGroupLayout = null;
    this.pipelineLayout = null;
    this.computePipeline = null;
    this.buffer = null;
    this.sampler = null;
    this.textureFormat = 'rgba8unorm';
    this.canvasWidth = 0;
    this.canvasHeight = 0;
    this.currentScale = 1.0;
    this.currentRotation = 0;
    this.currentTransform = { x: 0, y: 0, width: 0, height: 0 };
    this.outputTexture = null;
    
    // Initialize WebGPU
    this.init();
  }
  
  async init() {
    try {
      const canvas = this.canvas;
      this.canvasWidth = canvas.width;
      this.canvasHeight = canvas.height;
      
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) {
        console.error('WebGPU not available');
        return;
      }
      
      this.device = await adapter.requestDevice();
      this.deviceQueue = await adapter.queue;
      
      // Configure canvas
      const format = navigator.gpu.getPreferredCanvasFormat();
      this.deviceQueue.configureCanvas(this.canvas, {
        format: this.textureFormat,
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
        bindGroupLayouts: [
          this.device.createPipelineLayoutLayout({
            entries: [
              { binding: 0, resource: { type: 'uniform' } },
              { binding: 1, resource: { type: 'sampler' } },
              { binding: 2, resource: { type: 'texture', view: null } },
              { binding: 3, resource: { type: 'storage', view: null } }
            ]
          })
        ]
      });
      
      // Create compute pipeline
      this.computePipeline = this.device.createComputePipeline({
        layout: this.pipelineLayout,
        compute: {
          module: this.device.createShaderModule({
            code: `
              @group(0) @binding(0) var<uniform> params;
              @group(0) @binding(1) var sampler;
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
          
        `
      });
      
      this.computePipeline = this.device.createComputePipeline({
        layout: this.pipelineLayout,
        compute: {
          module: this.device.createShaderModule({ code: shaderCode }),
          entryPoint: "main"
        }
      });
      
      // Create buffer for PDF parameters
      this.buffer = this.device.createBuffer({
        size: 6 * 4, // 6 floats
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
      });
      
      // Create sampler
      this.sampler = this.device.createSampler({
        magFilter: 'linear',
        minFilter: 'linear'
      });
      
      // Create texture for output
      this.texture = this.device.createTexture({
        size: [this.canvasWidth, this.canvasHeight, 1],
        format: this.textureFormat,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST
      });
      
      // Create texture sampler
      this.sampler = this.device.createSampler({
        magFilter: 'linear',
        minFilter: 'linear'
      });
      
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
    this.deviceQueue.writeBuffer(this.buffer, 0, bufferData);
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
    const bufferData = new Float32Array([
      this.params.scale,
      this.params.rotation,
      this.params.x,
      this.params.y,
      this.params.width,
      this.params.height
    ]);
    this.deviceQueue.writeBuffer(this.buffer, 0, bufferData);
    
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
    
    // Load sample PDF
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