// app.js - Lógica para cargar JPG y sustituir por SVG inline, cambiar tamaño y color fill.

const jpgInput = document.getElementById('jpgInput');
const svgInput = document.getElementById('svgInput');
const previewWrapper = document.getElementById('previewWrapper');
const rasterPreview = document.getElementById('rasterPreview');
const sizeButtons = document.querySelectorAll('.size-btn');
const resetBtn = document.getElementById('resetBtn');
const svgTools = document.getElementById('svgTools');
const fillColor = document.getElementById('fillColor');

let currentMode = 'none'; // 'raster' or 'svg'
let currentSvgElement = null;
let lastRasterDataURL = null;

function sanitizeSvg(svgText) {
  // Básico: elimina etiquetas <script> para mayor seguridad y retorna el texto limpio
  return svgText.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
}

jpgInput.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    alert('Selecciona un archivo de imagen JPG válido.');
    return;
  }
  const reader = new FileReader();
  reader.onload = function(ev) {
    lastRasterDataURL = ev.target.result;
    showRaster(lastRasterDataURL);
  };
  reader.readAsDataURL(file);
});

svgInput.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.type !== 'image/svg+xml') {
    alert('Selecciona un archivo SVG válido.');
    return;
  }
  const reader = new FileReader();
  reader.onload = function(ev) {
    const raw = ev.target.result;
    const cleaned = sanitizeSvg(raw);
    showInlineSvg(cleaned);
  };
  // read as text to be able to insert inline and manipulate attributes
  reader.readAsText(file);
});

function showRaster(dataUrl) {
  // clean wrapper and show <img>
  previewWrapper.innerHTML = '';
  rasterPreview.src = dataUrl;
  rasterPreview.style.display = 'block';
  previewWrapper.appendChild(rasterPreview);
  currentMode = 'raster';
  currentSvgElement = null;
  svgTools.style.display = 'none';
}

function showInlineSvg(svgText) {
  // parse and sanitize with DOMParser to avoid auto-execution
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  // remove any script nodes that could have survived
  const scripts = doc.querySelectorAll('script');
  scripts.forEach(s => s.remove());

  const svgEl = doc.documentElement;

  // ensure viewBox exists for responsive scaling; if not, try to infer from width/height
  if (!svgEl.hasAttribute('viewBox')) {
    const w = svgEl.getAttribute('width');
    const h = svgEl.getAttribute('height');
    if (w && h) {
      svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svgEl.removeAttribute('width');
      svgEl.removeAttribute('height');
    }
  }

  // inline into wrapper (replace content)
  previewWrapper.innerHTML = '';
  // adopt node into current document to ensure it's manipulable
  const adopted = document.adoptNode(svgEl);
  // remove potentially harmful on* attributes
  [...adopted.querySelectorAll('*')].forEach(node => {
    for (let i = node.attributes.length - 1; i >= 0; i--) {
      const name = node.attributes[i].name;
      if (/^on/i.test(name)) node.removeAttribute(name);
    }
  });

  previewWrapper.appendChild(adopted);
  currentMode = 'svg';
  currentSvgElement = adopted;
  rasterPreview.style.display = 'none';
  // show svg tools if there exist fill attributes
  const hasFill = !!adopted.querySelector('[fill]') || adopted.hasAttribute('fill');
  svgTools.style.display = hasFill ? 'block' : 'none';
}

// Tamaño
sizeButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    sizeButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const size = btn.dataset.size;
    previewWrapper.classList.remove('size-small','size-medium','size-large');
    previewWrapper.classList.add(`size-${size}`);
  });
});

// Reset: quita SVG y vuelve a JPG si hay
resetBtn.addEventListener('click', () => {
  if (lastRasterDataURL) {
    showRaster(lastRasterDataURL);
  } else {
    // dejar vacío
    previewWrapper.innerHTML = '';
    rasterPreview.style.display = 'none';
    currentMode = 'none';
    currentSvgElement = null;
    svgTools.style.display = 'none';
  }
  // limpiar inputs
  jpgInput.value = '';
  svgInput.value = '';
});

// Cambiar color de fill en el SVG inline
fillColor.addEventListener('input', () => {
  if (!currentSvgElement) return;
  const color = fillColor.value;
  // Aplica fill sólo a elementos que tenían fill explícito (no queremos tocar strokes)
  const elements = currentSvgElement.querySelectorAll('[fill]');
  elements.forEach(el => {
    el.setAttribute('fill', color);
  });
  // si el root tiene fill, aplicarlo también
  if (currentSvgElement.hasAttribute('fill')) {
    currentSvgElement.setAttribute('fill', color);
  }
});

// OPTIONAL: permitir arrastrar y soltar archivos sobre la previsualización
previewWrapper.addEventListener('dragover', (e) => {
  e.preventDefault();
  previewWrapper.classList.add('drag-over');
});
previewWrapper.addEventListener('dragleave', () => {
  previewWrapper.classList.remove('drag-over');
});
previewWrapper.addEventListener('drop', (e) => {
  e.preventDefault();
  previewWrapper.classList.remove('drag-over');
  const f = e.dataTransfer.files[0];
  if (!f) return;
  if (f.type === 'image/svg+xml') {
    // simula la carga del input svg
    const reader = new FileReader();
    reader.onload = ev => showInlineSvg(sanitizeSvg(ev.target.result));
    reader.readAsText(f);
  } else if (f.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = ev => {
      lastRasterDataURL = ev.target.result;
      showRaster(lastRasterDataURL);
    };
    reader.readAsDataURL(f);
  } else {
    alert('Tipo de archivo no soportado.');
  }
});
