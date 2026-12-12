// SPDX-License-Identifier: AGPL-3.0-or-later
// Apenas a imagem normalizada chega à API. As fotos originais ficam em memória no navegador.
const maxUpload = 8 * 1024 * 1024;
const maxOutput = 160 * 1024;
const pngPrefix = 'data:image/png;base64,';

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function signatureImageInfo(bytes) {
  const fail = () => { throw new Error('Escolha uma imagem PNG ou JPEG válida.'); };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width, height, type;
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && view.getUint32(12) === 0x49484452) {
    width = view.getUint32(16); height = view.getUint32(20); type = 'image/png';
  } else if (bytes.length > 4 && view.getUint16(0) === 0xffd8) {
    type = 'image/jpeg';
    let off = 2;
    while (off + 3 < bytes.length && bytes[off] === 0xff) {
      while (off < bytes.length && bytes[off] === 0xff) off++;
      const marker = bytes[off++];
      if (marker === 0xda || marker === 0xd9 || off + 2 > bytes.length) break;
      const size = view.getUint16(off);
      if (size < 2 || off + size > bytes.length) break;
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker) && size >= 8) {
        height = view.getUint16(off + 3); width = view.getUint16(off + 5); break;
      }
      off += size;
    }
  }
  if (!width || !height) fail();
  if (width > 16384 || height > 16384 || width * height > 40000000)
    throw new Error('Recorte a foto em torno da assinatura e escolha o arquivo novamente.');
  return {type, width, height};
}

// A transparência equivale ao papel branco. A luminosidade do papel é estimada a partir da própria imagem.
export function isolateSignature(pixels, width, height) {
  const luma = (i) => {
    const y = (pixels[i] * 54 + pixels[i + 1] * 183 + pixels[i + 2] * 19) / 256;
    return Math.round(255 - (255 - y) * pixels[i + 3] / 255);
  };
  const histogram = new Uint32Array(256);
  for (let i = 0; i < pixels.length; i += 4) histogram[luma(i)]++;
  let paper = 0, count = 0;
  for (; paper < 255; paper++) {
    count += histogram[paper];
    if (count >= width * height * .85) break;
  }
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4, contrast = paper - luma(i);
      const opacity = contrast <= 18 ? 0 : Math.min(255, Math.round((contrast - 18) * 1.8));
      pixels[i] = 25; pixels[i + 1] = 43; pixels[i + 2] = 58;
      pixels[i + 3] = opacity;
      if (opacity > 20) {
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < left || bottom < top) throw new Error('A imagem está sem traço visível. Use uma assinatura escura em fundo claro.');
  return {left, top, width:right - left + 1, height:bottom - top + 1};
}

function normalizedImage(source) {
  const width = source.naturalWidth || source.width, height = source.naturalHeight || source.height;
  const scale = Math.min(1, 1600 / width, 1100 / height);
  const work = canvasOf(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  const ctx = work.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(source, 0, 0, work.width, work.height);
  const imageData = ctx.getImageData(0, 0, work.width, work.height);
  const crop = isolateSignature(imageData.data, work.width, work.height);
  ctx.putImageData(imageData, 0, 0);
  let factor = Math.min(1, 550 / crop.width, 170 / crop.height);
  // Conserva a proporção e uma margem no recorte. Se uma foto ainda for grande, reduz a saída.
  for (let attempt = 0; attempt < 4; attempt++) {
    const inkWidth = Math.max(1, Math.round(crop.width * factor));
    const inkHeight = Math.max(1, Math.round(crop.height * factor));
    const output = canvasOf(inkWidth + 10, inkHeight + 10);
    const result = output.getContext('2d');
    result.imageSmoothingQuality = 'high';
    result.drawImage(work, crop.left, crop.top, crop.width, crop.height, 5, 5, inkWidth, inkHeight);
    const data = output.toDataURL('image/png');
    if (data.startsWith(pngPrefix) && data.length - pngPrefix.length <= 4 * Math.floor(maxOutput / 3)) return data;
    factor *= .72;
  }
  throw new Error('A foto ainda está grande. Recorte a imagem em torno da assinatura e tente de novo.');
}

async function uploadedImage(file) {
  if (!file.size || file.size > maxUpload) throw new Error('Escolha um PNG ou JPEG de até 8 MiB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const {type} = signatureImageInfo(bytes);
  const src = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo escolhido.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(new Blob([bytes], {type}));
  });
  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('O navegador não conseguiu abrir esta imagem. Tente outro PNG ou JPEG.'));
    img.src = src;
  });
  return normalizedImage(img);
}

export function signatureView(h) {
  h.layout(h.head('Minha assinatura', 'Crie a assinatura que deseja aplicar aos seus documentos e relatórios.') +
    `<section id="signature-editor" class="signature-editor" aria-label="Cadastro da minha assinatura">
      <div class="card stack signature-input">
        <h2>Desenhar assinatura</h2>
        <p id="signature-pad-hint" class="muted">Assine no quadro com o mouse, o dedo ou uma caneta digital.</p>
        <div class="signature-sheet"><canvas width="1080" height="350" aria-label="Quadro para desenhar a assinatura" aria-describedby="signature-pad-hint">Use a opção Enviar imagem da assinatura.</canvas></div>
        <div><button type="button" data-sig="clear" disabled>Limpar desenho</button></div>
        <div class="signature-upload">
          <label for="signature-file">Enviar imagem da assinatura</label>
          <input id="signature-file" type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" aria-describedby="signature-file-hint" disabled>
          <p id="signature-file-hint" class="small muted">PNG ou JPEG de até 8 MiB. Para usar uma foto, recorte-a junto ao traço e prefira papel claro.</p>
        </div>
      </div>
      <div class="card stack signature-review">
        <h2>Prévia no documento</h2>
        <div class="signature-paper"><div class="signature-impression"><img alt="Prévia da sua assinatura" hidden><span data-sig="empty">Nenhuma assinatura cadastrada</span></div><span class="signature-rule">Assinatura</span></div>
        <p aria-live="polite" aria-atomic="true" data-sig="state">Carregando sua assinatura…</p>
        <div class="actions">
          <button type="button" class="primary" data-sig="save" disabled>Salvar assinatura</button>
          <button type="button" data-sig="discard" hidden>Descartar alteração</button>
          <button type="button" data-sig="retry" hidden>Carregar versão salva</button>
        </div>
        <div><button type="button" class="quiet" data-sig="remove" hidden>Remover assinatura salva</button></div>
        <p class="small muted">Ao conferir um documento e confirmar que deseja assiná-lo, a imagem acompanha a identificação da sua conta.</p>
      </div>
    </section>`, 'signature');
  const root = document.getElementById('signature-editor');
  const el = key => root.querySelector('[data-sig="' + key + '"]');
  const canvas = root.querySelector('canvas'), preview = root.querySelector('img');
  const fileInput = root.querySelector('input[type=file]');
  const pad = canvas.getContext('2d');
  let saved = '', draft = '', revision = 0, ready = false, busy = false, hasInk = false;
  let pointer = null, last, imageTicket = 0, conflict = false;
  const live = () => root.isConnected;
  const setStatus = (message) => { el('state').textContent = message; };
  const clearPad = () => { pad.clearRect(0, 0, canvas.width, canvas.height); hasInk = false; };
  function refresh(message) {
    if (!live()) return;
    const dirty = draft !== saved;
    if (draft && preview.getAttribute('src') !== draft) preview.src = draft;
    if (!draft) preview.removeAttribute('src');
    preview.hidden = !draft;
    el('empty').hidden = !!draft;
    el('empty').textContent = saved && !draft ? 'Assinatura será removida' : 'Nenhuma assinatura cadastrada';
    fileInput.disabled = !ready || busy || pointer !== null;
    el('clear').disabled = !ready || busy || !hasInk || pointer !== null;
    el('discard').hidden = !dirty;
    el('discard').disabled = busy || pointer !== null;
    el('remove').hidden = !saved || !draft;
    el('remove').disabled = !ready || busy || pointer !== null;
    el('save').disabled = !ready || busy || !dirty || conflict || pointer !== null;
    el('save').textContent = saved && !draft ? 'Confirmar remoção' : 'Salvar assinatura';
    el('retry').hidden = ready && !conflict || busy;
    el('retry').textContent = dirty ? 'Descartar rascunho e carregar versão salva' : 'Carregar versão salva';
    canvas.setAttribute('aria-disabled', String(!ready || busy));
    h.setDirty?.(dirty || pointer !== null);
    if (message !== undefined) setStatus(message);
  }
  function adopt(record) {
    saved = typeof record?.image === 'string' && record.image.startsWith(pngPrefix) ? record.image : '';
    revision = record?.revision ?? 0;
    draft = saved;
    ready = true;
    conflict = false;
    clearPad();
    fileInput.value = '';
  }
  async function load() {
    if (busy) return;
    imageTicket++;
    busy = true;
    refresh('Carregando sua assinatura…');
    try {
      const data = await h.api('my-signature');
      if (!live()) return;
      adopt(data);
      setStatus(saved ? 'Assinatura salva nesta conta.' : 'Desenhe no quadro ou escolha um arquivo para começar.');
    } catch (e) {
      if (live()) setStatus(e.message || 'A assinatura não pôde ser carregada.');
    } finally { busy = false; refresh(); }
  }
  async function save() {
    if (!ready || busy || conflict || pointer !== null || draft === saved) return;
    busy = true; imageTicket++;
    refresh('Salvando alteração…');
    try {
      const data = await h.api('my-signature', {image:draft, revision});
      if (!live()) return;
      adopt(data);
      const message = saved ? 'Assinatura salva nesta conta.' : 'Assinatura removida desta conta.';
      setStatus(message); h.say?.(message);
    } catch (e) {
      if (!live()) return;
      conflict = e.status === 409;
      setStatus(conflict ? 'Outra janela alterou a assinatura. Confira a versão salva antes de voltar a editar.' : (e.message || 'A assinatura não pôde ser salva.'));
    } finally { busy = false; refresh(); }
  }

  function discard(message) {
    imageTicket++; clearPad(); fileInput.value = '';
    draft = saved; refresh(message);
  }
  el('retry').onclick = load;
  el('save').onclick = save;
  el('clear').onclick = () => discard('Quadro limpo. Você pode desenhar novamente.');
  el('discard').onclick = () => discard('Alteração descartada.');
  el('remove').onclick = () => {
    imageTicket++; clearPad(); fileInput.value = ''; draft = '';
    refresh('Para remover a imagem desta conta, escolha Confirmar remoção.');
  };
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file || busy || !ready) return;
    const ticket = ++imageTicket;
    busy = true; refresh('Preparando a imagem…');
    try {
      const image = await uploadedImage(file);
      if (!live() || ticket !== imageTicket) return;
      clearPad(); draft = image;
      setStatus('Confira a prévia e escolha Salvar assinatura.');
    } catch (e) {
      if (live() && ticket === imageTicket) setStatus(e.message || 'Não foi possível preparar a imagem.');
    } finally { fileInput.value = ''; busy = false; refresh(); }
  };

  function point(event) {
    const box = canvas.getBoundingClientRect();
    return {x:(event.clientX - box.left) * canvas.width / box.width, y:(event.clientY - box.top) * canvas.height / box.height};
  }
  canvas.onpointerdown = event => {
    if (!ready || busy || pointer !== null || !event.isPrimary || event.button !== 0) return;
    event.preventDefault(); imageTicket++;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    last = point(event);
    pad.strokeStyle = '#192b3a'; pad.fillStyle = '#192b3a'; pad.lineWidth = 5;
    pad.lineCap = 'round'; pad.lineJoin = 'round';
    pad.beginPath(); pad.arc(last.x, last.y, pad.lineWidth / 2, 0, Math.PI * 2); pad.fill();
    hasInk = true; refresh('Desenhando…');
  };
  function drawTo(event) {
    const next = point(event);
    pad.beginPath(); pad.moveTo(last.x, last.y); pad.lineTo(next.x, next.y); pad.stroke(); last = next;
  }
  canvas.onpointermove = event => {
    if (event.pointerId !== pointer) return;
    event.preventDefault();
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) drawTo(sample);
  };
  function endStroke(event) {
    if (event.pointerId !== pointer) return;
    if (event.type === 'pointerup') drawTo(event);
    pointer = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    try {
      draft = normalizedImage(canvas);
      refresh('Confira a prévia e escolha Salvar assinatura.');
    } catch (e) { refresh(e.message); }
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = endStroke;
  load();
}
