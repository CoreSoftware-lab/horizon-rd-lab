/* Horizon Inc. R&D Lab — WebGPU Image Filters
 * Zero-backend, client-side GPU-accelerated image processing.
 * Falls back to Canvas 2D when WebGPU is unavailable.
 */

(function () {
  'use strict';

  // ── DOM elements ───────────────────────────────────────────────
  const fileInput     = document.getElementById('file-input');
  const dropZone      = document.getElementById('drop-zone');
  const inputCanvas   = document.getElementById('input-canvas');
  const outputCanvas  = document.getElementById('output-canvas');
  const noImage       = document.getElementById('no-image');
  const gpuDot        = document.getElementById('gpu-dot');
  const gpuText       = document.getElementById('gpu-text');
  const engineValue   = document.getElementById('engine-value');
  const btnReset      = document.getElementById('btn-reset');
  const btnDownload   = document.getElementById('btn-download');

  const filterInputs = {
    grayscale: document.getElementById('filter-grayscale'),
    sepia:     document.getElementById('filter-sepia'),
    blur:      document.getElementById('filter-blur'),
    brightness:document.getElementById('filter-brightness'),
    contrast:  document.getElementById('filter-contrast'),
    saturate:  document.getElementById('filter-saturate'),
    invert:    document.getElementById('filter-invert'),
  };

  // ── State ──────────────────────────────────────────────────────
  let imageBitmap = null;        // decoded source image
  let useWebGPU = false;         // whether WebGPU is active
  let device = null;             // GPU device
  let context = null;            // GPU canvas context
  let outputTexture = null;      // storage texture for compute output
  let pipelines = {};            // color + blur pipelines
  let bindings = {};             // bind groups
  let blurPasses = 0;            // current blur strength in passes

  // ── Initialization ─────────────────────────────────────────────
  async function init() {
    await tryInitWebGPU();
    wireEvents();
  }

  async function tryInitWebGPU() {
    if (!navigator.gpu) {
      setEngine('Canvas 2D (WebGPU not available)', false);
      return;
    }
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) throw new Error('no WebGPU adapter');
      device = await adapter.requestDevice();
      context = outputCanvas.getContext('webgpu');
      setEngine('WebGPU', true);
      useWebGPU = true;
    } catch (err) {
      console.warn('WebGPU init failed:', err);
      setEngine('Canvas 2D (WebGPU init failed)', false);
    }
  }

  function setEngine(label, gpu) {
    useWebGPU = gpu;
    engineValue.textContent = label;
    if (gpuDot) {
      gpuDot.className = 'badge-dot ' + (gpu ? 'gpu-on' : 'gpu-off');
    }
    if (gpuText) {
      gpuText.textContent = gpu ? 'WebGPU active' : 'WebGPU unavailable — Canvas 2D fallback';
    }
  }

  // ── Image loading ──────────────────────────────────────────────
  function loadFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    createImageBitmap(url).then((bitmap) => {
      URL.revokeObjectURL(url);
      setImageBitmap(bitmap);
    }).catch((err) => {
      console.error('Failed to decode image:', err);
      alert('Could not decode image file.');
    });
  }

  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length) loadFile(files[0]);
  });
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length) loadFile(e.target.files[0]);
  });

  function setImageBitmap(bitmap) {
    imageBitmap = bitmap;
    inputCanvas.hidden = false;
    inputCanvas.width = bitmap.width;
    inputCanvas.height = bitmap.height;
    const ctx = inputCanvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);

    outputCanvas.hidden = false;
    outputCanvas.width = bitmap.width;
    outputCanvas.height = bitmap.height;
    noImage.hidden = true;

    if (useWebGPU) {
      initWebGPUResources(bitmap.width, bitmap.height);
    }
    render();
    btnDownload.hidden = false;
  }

  // ── WebGPU resources ───────────────────────────────────────────
  async function initWebGPUResources(width, height) {
    if (!device || !context) return;

    const presentationFormat = navigator.gpu.getPreferredCanvasFormat();
    context.configure({
      device,
      format: presentationFormat,
      width,
      height,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST,
    });

    // Source texture (sampled)
    const sourceTexture = device.createTexture({
      size: [width, height, 1],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });

    // Intermediate texture (storage) for color pass
    const intermediateTexture = device.createTexture({
      size: [width, height, 1],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    });

    // Output texture (storage)
    outputTexture = device.createTexture({
      size: [width, height, 1],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    });

    // Upload source image data to the source texture
    const imageData = bitmapToRGBA(imageBitmap, width, height);
    device.queue.writeTexture(
      { texture: sourceTexture },
      imageData,
      { bytesPerRow: width * 4 },
      [width, height, 1]
    );

    // Build pipelines
    pipelines.color = await createColorPipeline(device, sourceTexture, intermediateTexture);
    pipelines.blurH = await createBlurPipeline(device, intermediateTexture, outputTexture, true);
    pipelines.blurV = await createBlurPipeline(device, outputTexture, intermediateTexture, false);

    // Bind groups
    const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });

    // Store reusable objects on device for render()
    device._sourceTexture = sourceTexture;
    device._intermediate = intermediateTexture;
    device._sampler = sampler;
  }

  function bitmapToRGBA(bitmap, width, height) {
    const temp = document.createElement('canvas');
    temp.width = width;
    temp.height = height;
    const ctx = temp.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, width, height).data; // Uint8ClampedArray
  }

  // ── Pipelines ──────────────────────────────────────────────────
  async function createColorPipeline(device, srcTex, dstTex) {
    const module = device.createShaderModule({
      code: `
        struct Params {
          grayscale : f32,
          sepia     : f32,
          brightness: f32,
          contrast  : f32,
          saturate  : f32,
          invert    : f32,
        };
        @group(0) @binding(0) var src : texture_2d<f32>;
        @group(0) @binding(1) var samp : sampler;
        @group(0) @binding(2) var<storage, read_write> dst : texture_storage_2d<rgba8unorm, write>;
        @group(0) @binding(3) var<uniform> params : Params;

        @compute @workgroup_size(16, 16)
        fn main(@builtin(global_invocation_id) id : vec3<u32>) {
          let size = textureDimensions(src);
          if (id.x >= size.x || id.y >= size.y) { return; }

          let color = textureSample(src, samp, vec2<f32>(id) / vec2<f32>(size));
          let rgb = color.rgb;

          // Luminance
          let lum = dot(rgb, vec3<f32>(0.2126, 0.7152, 0.0722));

          // Grayscale
          rgb = mix(rgb, vec3<f32>(lum), params.grayscale);

          // Sepia
          let sepiaR = rgb.r * 0.393 + rgb.g * 0.769 + rgb.b * 0.189;
          let sepiaG = rgb.r * 0.349 + rgb.g * 0.686 + rgb.b * 0.168;
          let sepiaB = rgb.r * 0.272 + rgb.g * 0.534 + rgb.b * 0.131;
          rgb = mix(rgb, vec3<f32>(sepiaR, sepiaG, sepiaB), params.sepia);

          // Brightness
          rgb = rgb * params.brightness;

          // Contrast around 0.5
          rgb = mix(vec3<f32>(0.5), rgb, params.contrast);

          // Saturate around luminance
          rgb = mix(vec3<f32>(lum), rgb, params.saturate);

          // Invert
          rgb = mix(rgb, 1.0 - rgb, params.invert);

          rgb = clamp(rgb, 0.0, 1.0);

          textureStore(dst, vec2<i32>(id.x, id.y), vec4<f32>(rgb, color.a));
        }
      `,
    });

    const pipeline = device.createComputePipeline({
      layout: 'auto',
      compute: {
        module,
        entryPoint: 'main',
      },
    });

    return { pipeline, module, srcTex, dstTex };
  }

  async function createBlurPipeline(device, srcTex, dstTex, horizontal) {
    const module = device.createShaderModule({
      code: `
        struct Params {
          radius : f32,
          horizontal : f32,
        };
        @group(0) @binding(0) var src : texture_2d<f32>;
        @group(0) @binding(1) var samp : sampler;
        @group(0) @binding(2) var<storage, read_write> dst : texture_storage_2d<rgba8unorm, write>;
        @group(0) @binding(3) var<uniform> params : Params;

        @compute @workgroup_size(16, 16)
        fn main(@builtin(global_invocation_id) id : vec3<u32>) {
          let size = textureDimensions(src);
          if (id.x >= size.x || id.y >= size.y) { return; }

          let radius = params.radius;
          let dir = vec2<f32>(params.horizontal, 1.0 - params.horizontal);
          let acc = vec4<f32>(0.0);
          let weightSum = 0.0;

          // Gaussian kernel (approximated)
          const steps = 9;
          for (let i = 0; i < steps; i++) {
            let offset = f32(i - 4) * radius * 0.5;
            let uv = (vec2<f32>(id) + vec2<f32>(offset * dir.x, offset * dir.y)) / vec2<f32>(size);
            let w = exp(-(offset * offset) / (2.0 * (radius * radius + 0.0001)));
            acc += textureSampleLevel(src, samp, uv, 0.0) * w;
            weightSum += w;
          }

          textureStore(dst, vec2<i32>(id.x, id.y), acc / weightSum);
        }
      `,
    });

    const pipeline = device.createComputePipeline({
      layout: 'auto',
      compute: {
        module,
        entryPoint: 'main',
      },
    });

    return { pipeline, module, srcTex, dstTex };
  }

  // ── Render ─────────────────────────────────────────────────────
  function render() {
    if (!imageBitmap) return;

    const params = {
      grayscale: parseFloat(filterInputs.grayscale.value),
      sepia: parseFloat(filterInputs.sepia.value),
      blur: parseFloat(filterInputs.blur.value),
      brightness: parseFloat(filterInputs.brightness.value),
      contrast: parseFloat(filterInputs.contrast.value),
      saturate: parseFloat(filterInputs.saturate.value),
      invert: parseFloat(filterInputs.invert.value),
    };

    if (useWebGPU && device && pipelines.color) {
      renderWebGPU(params);
    } else {
      renderCanvas2D(params);
    }
  }

  async function renderWebGPU(params) {
    const width = imageBitmap.width;
    const height = imageBitmap.height;

    // Re-upload source if dimensions changed or texture missing
    const srcTex = device._sourceTexture;
    if (srcTex.width !== width || srcTex.height !== height) {
      initWebGPUResources(width, height);
      return;
    }

    const imageData = bitmapToRGBA(imageBitmap, width, height);
    device.queue.writeTexture(
      { texture: srcTex },
      imageData,
      { bytesPerRow: width * 4 },
      [width, height, 1]
    );

    const color = pipelines.color;
    const blurH = pipelines.blurH;
    const blurV = pipelines.blurV;
    const sampler = device._sampler;

    // Uniform buffer for color params
    const colorUniform = device.createBuffer({
      size: 6 * 4, // 6 f32
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(colorUniform, 0, new Float32Array([
      params.grayscale,
      params.sepia,
      params.brightness,
      params.contrast,
      params.saturate,
      params.invert,
    ]));

    const colorBindGroup = device.createBindGroup({
      layout: color.pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: srcTex.createView() },
        { binding: 1, resource: sampler },
        { binding: 2, resource: device._intermediate.createView() },
        { binding: 3, resource: { buffer: colorUniform } },
      ],
    });

    // Uniform buffer for blur params
    const blurRadius = Math.max(0, params.blur);
    const blurUniform = device.createBuffer({
      size: 2 * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(blurUniform, 0, new Float32Array([blurRadius, 1]));

    const blurHBindGroup = device.createBindGroup({
      layout: blurH.pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: device._intermediate.createView() },
        { binding: 1, resource: sampler },
        { binding: 2, resource: outputTexture.createView() },
        { binding: 3, resource: { buffer: blurUniform } },
      ],
    });

    device.queue.writeBuffer(blurUniform, 0, new Float32Array([blurRadius, 0]));
    const blurVBindGroup = device.createBindGroup({
      layout: blurV.pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: outputTexture.createView() },
        { binding: 1, resource: sampler },
        { binding: 2, resource: device._intermediate.createView() },
        { binding: 3, resource: { buffer: blurUniform } },
      ],
    });

    const encoder = device.createCommandEncoder();

    // Color pass: srcTex -> intermediate
    {
      const pass = encoder.beginComputePass();
      pass.setPipeline(color.pipeline);
      pass.setBindGroup(0, colorBindGroup);
      const groupsX = Math.ceil(width / 16);
      const groupsY = Math.ceil(height / 16);
      pass.dispatchWorkgroups(groupsX, groupsY);
      pass.end();
    }

    // Blur passes: ping-pong between intermediate and outputTexture
    let passes = Math.max(1, Math.round(blurRadius));
    let src = device._intermediate;
    let dst = outputTexture;
    for (let i = 0; i < passes; i++) {
      const pass = encoder.beginComputePass();
      // Horizontal: intermediate -> outputTexture
      pass.setPipeline(blurH.pipeline);
      pass.setBindGroup(0, blurHBindGroup);
      pass.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 16));
      pass.end();

      if (i < passes - 1) {
        const pass2 = encoder.beginComputePass();
        // Vertical: outputTexture -> intermediate
        pass2.setPipeline(blurV.pipeline);
        pass2.setBindGroup(0, blurVBindGroup);
        pass2.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 16));
        pass2.end();
      }
    }

    // Copy final result (intermediate or outputTexture) to canvas
    // After the loop: odd number of H passes means result is in outputTexture;
    // even means result is in intermediateTexture (last write was V).
    // Always end with an H pass into outputTexture so we have a single source to copy.
    if (passes % 2 === 0) {
      const pass = encoder.beginComputePass();
      pass.setPipeline(blurH.pipeline);
      pass.setBindGroup(0, blurHBindGroup);
      pass.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 16));
      pass.end();
    }

    encoder.copyTextureToTexture(
      { texture: outputTexture },
      { texture: context.getCurrentTexture() },
      [width, height, 1]
    );

    device.queue.submit([encoder.finish()]);
  }

  function renderCanvas2D(params) {
    const width = imageBitmap.width;
    const height = imageBitmap.height;
    const ctx = outputCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imageBitmap, 0, 0);

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    // Precompute separable blur kernel
    const blurRadius = Math.max(0, params.blur);
    const kernel = buildGaussianKernel(blurRadius);

    // Apply color matrix per pixel
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i] / 255;
      let g = data[i + 1] / 255;
      let b = data[i + 2] / 255;

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      // Grayscale
      r = lerp(r, lum, params.grayscale);
      g = lerp(g, lum, params.grayscale);
      b = lerp(b, lum, params.grayscale);

      // Sepia
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = lerp(r, sr, params.sepia);
      g = lerp(g, sg, params.sepia);
      b = lerp(b, sb, params.sepia);

      // Brightness
      r *= params.brightness;
      g *= params.brightness;
      b *= params.brightness;

      // Contrast around 0.5
      r = lerp(0.5, r, params.contrast);
      g = lerp(0.5, g, params.contrast);
      b = lerp(0.5, b, params.contrast);

      // Saturate around luminance
      const lum2 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lerp(lum2, r, params.saturate);
      g = lerp(lum2, g, params.saturate);
      b = lerp(lum2, b, params.saturate);

      // Invert
      r = lerp(r, 1 - r, params.invert);
      g = lerp(g, 1 - g, params.invert);
      b = lerp(b, 1 - b, params.invert);

      r = clamp(r, 0, 1);
      g = clamp(g, 0, 1);
      b = clamp(b, 0, 1);

      data[i]     = r * 255;
      data[i + 1] = g * 255;
      data[i + 2] = b * 255;
    }

    ctx.putImageData(imageData, 0, 0);

    // Blur (separable box/gaussian approximation via two passes)
    if (blurRadius > 0) {
      const temp = ctx.createImageData(width, height);
      // Horizontal pass
      separableConvolve(data, temp.data, width, height, kernel, true);
      // Vertical pass
      separableConvolve(temp.data, data, width, height, kernel, false);
      ctx.putImageData(imageData, 0, 0);
    }
  }

  function buildGaussianKernel(radius) {
    const sigma = Math.max(0.5, radius);
    const size = Math.max(1, Math.ceil(sigma * 3)) * 2 + 1;
    const kernel = new Float32Array(size);
    const center = Math.floor(size / 2);
    let sum = 0;
    for (let i = 0; i < size; i++) {
      const d = i - center;
      kernel[i] = Math.exp(-(d * d) / (2 * sigma * sigma));
      sum += kernel[i];
    }
    for (let i = 0; i < size; i++) kernel[i] /= sum;
    return kernel;
  }

  function separableConvolve(src, dst, width, height, kernel, horizontal) {
    const size = kernel.length;
    const half = Math.floor(size / 2);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let r = 0, g = 0, b = 0, a = 0, wsum = 0;
        for (let k = 0; k < size; k++) {
          const wx = horizontal ? Math.max(0, Math.min(width - 1, x + k - half)) : x;
          const wy = horizontal ? y : Math.max(0, Math.min(height - 1, y + k - half));
          const idx = (wy * width + wx) * 4;
          const w = kernel[k];
          r += src[idx] * w;
          g += src[idx + 1] * w;
          b += src[idx + 2] * w;
          a += src[idx + 3] * w;
          wsum += w;
        }
        const out = (y * width + x) * 4;
        dst[out]     = r / wsum;
        dst[out + 1] = g / wsum;
        dst[out + 2] = b / wsum;
        dst[out + 3] = a / wsum;
      }
    }
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ── Events ─────────────────────────────────────────────────────
  function wireEvents() {
    Object.values(filterInputs).forEach((input) => {
      input.addEventListener('input', render);
    });

    btnReset.addEventListener('click', () => {
      filterInputs.grayscale.value = 0;
      filterInputs.sepia.value = 0;
      filterInputs.blur.value = 0;
      filterInputs.brightness.value = 1;
      filterInputs.contrast.value = 1;
      filterInputs.saturate.value = 1;
      filterInputs.invert.value = 0;
      render();
    });

    btnDownload.addEventListener('click', () => {
      const url = outputCanvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'filtered-image.png';
      a.click();
    });
  }

  // ── Start ──────────────────────────────────────────────────────
  init();

})();
