const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const uiTime = document.getElementById('uiTime');
const uiDate = document.getElementById('uiDate');
const uiWeekday = document.getElementById('uiWeekday');
const uiAddress = document.getElementById('uiAddress');
const uiCoords = document.getElementById('uiCoords');
const uiNote = document.getElementById('uiNote');
const uiNoteRow = document.getElementById('uiNoteRow');
const noteInput = document.getElementById('noteInput');

const previewModal = document.getElementById('previewModal');
const previewImg = document.getElementById('previewImg');
const btnShare = document.getElementById('btnShare');

const NOTE_STORAGE_KEY = 'camerapp_last_note';

let currentStream = null;
let facingMode = 'environment'; // 'environment' = trasera, 'user' = frontal
let latestData = {
  time: '',
  shortTime: '',
  dateShort: '',
  weekday: '',
  date: '',
  address: 'Ubicación no disponible',
  coords: ''
};
let capturedDataUrl = '';

function drawRoundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function capitalizeWord(word) {
  return word ? word.charAt(0).toLocaleUpperCase('es-PE') + word.slice(1) : '';
}

function wrapCanvasText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let current = '';

  words.forEach((word) => {
    const test = current ? `${current} ${word}` : word;
    if (context.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  });

  if (current) lines.push(current);
  return lines;
}

// 1. Reloj en vivo
function updateClock() {
  const now = new Date();
  latestData.time = now.toLocaleTimeString('es-PE', { hour12: false });
  latestData.shortTime = latestData.time.slice(0, 5);

  const weekdayShort = capitalizeWord(
    now.toLocaleDateString('es-PE', { weekday: 'short' }).replace('.', '')
  );
  const day = now.getDate();
  const monthShort = capitalizeWord(
    now.toLocaleDateString('es-PE', { month: 'short' }).replace('.', '')
  );
  const year = now.getFullYear();

  latestData.weekday = weekdayShort;
  latestData.dateShort = `${day} de ${monthShort} ${year}`;

  const rawDate = now.toLocaleDateString('es-PE', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  latestData.date = rawDate
    .replace(/^([^\s,]+)/, (match) => capitalizeWord(match))
    .replace(/\bde\s+([a-záéíóúñ]+)/i, (_, month) => `de ${capitalizeWord(month)}`);

  if (uiTime) uiTime.textContent = latestData.shortTime;
  if (uiDate) uiDate.textContent = latestData.dateShort;
  if (uiWeekday) uiWeekday.textContent = latestData.weekday;

  const note = noteInput.value.trim();
  if (uiNote) uiNote.textContent = note ? `🏷️ ${note}` : '';
  if (uiNoteRow) uiNoteRow.style.display = note ? 'inline-flex' : 'none';
}

// Restaurar última nota guardada
const savedNote = localStorage.getItem(NOTE_STORAGE_KEY);
if (savedNote) {
  noteInput.value = savedNote;
}

setInterval(updateClock, 1000);
updateClock();
noteInput.addEventListener('input', () => {
  localStorage.setItem(NOTE_STORAGE_KEY, noteInput.value);
  updateClock();
});

// 2. Iniciar cámara
async function startCamera() {
  if (currentStream) {
    currentStream.getTracks().forEach((track) => track.stop());
  }
  try {
    currentStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });
    video.srcObject = currentStream;
  } catch {
    alert('No se pudo acceder a la cámara. Verifica los permisos y que estés usando HTTPS o localhost.');
  }
}

// 3. Obtener GPS + dirección (Nominatim / OpenStreetMap)
function fetchLocation() {
  if (!navigator.geolocation) {
    uiAddress.textContent = 'Geolocalización no soportada';
    return;
  }

  uiAddress.textContent = '📍 Buscando señal GPS...';

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude.toFixed(6);
      const lon = pos.coords.longitude.toFixed(6);
      latestData.coords = `Lat: ${lat}, Lon: ${lon}`;
      uiCoords.textContent = latestData.coords;

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`
        );
        const data = await res.json();
        latestData.address = data.display_name || `${lat}, ${lon}`;
      } catch {
        latestData.address = `Coordenadas: ${lat}, ${lon}`;
      }
      uiAddress.textContent = `📍 ${latestData.address}`;
    },
    () => {
      latestData.address = 'Permiso de ubicación denegado';
      uiAddress.textContent = '⚠️ Activa el GPS y permite el acceso';
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

// 4. Tomar foto y estampar datos en el Canvas
function capturePhoto() {
  if (!video.videoWidth) return;

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const isLandscapePhoto = canvas.width > canvas.height;
  const baseDim = Math.min(canvas.width, canvas.height);
  const scale = Math.max(baseDim / 1080, 0.72) * (isLandscapePhoto ? 0.85 : 1);

  const pad = Math.round(28 * scale);
  const gap = Math.round(14 * scale);
  const lineGap = Math.round(12 * scale);

  const timeFontSize = Math.round(84 * scale);
  const dateFontSize = Math.round(27 * scale);
  const pillFontSize = Math.round(24 * scale);
  const coordsFontSize = Math.round(21 * scale);

  const note = noteInput.value.trim();
  const pillTexts = [];
  if (note) pillTexts.push(`🏷️ ${note}`);
  pillTexts.push(`📍 ${latestData.address}`);

  const maxStampWidth = canvas.width - pad * 2;
  const pillPadX = Math.round(18 * scale);
  const pillPadY = Math.round(12 * scale);
  const pillLineHeight = Math.round(32 * scale);
  const pillRadius = Math.round(10 * scale);

  ctx.save();
  ctx.font = `${pillFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

  const wrappedPills = pillTexts.map((text) => {
    const lines = wrapCanvasText(ctx, text, maxStampWidth - pillPadX * 2);
    const widestLine = lines.reduce(
      (max, line) => Math.max(max, ctx.measureText(line).width),
      0
    );
    const boxWidth = Math.min(maxStampWidth, Math.ceil(widestLine + pillPadX * 2));
    const boxHeight = pillPadY * 2 + lines.length * pillLineHeight;
    return { lines, boxWidth, boxHeight };
  });

  const headerHeight = Math.round(timeFontSize * 0.92);
  const pillsTotalHeight = wrappedPills.reduce(
    (sum, item) => sum + item.boxHeight + lineGap,
    0
  );
  const coordsText = latestData.coords || '';
  const coordsHeight = coordsText ? Math.round(coordsFontSize * 1.4) : 0;

  const totalStampHeight = headerHeight + gap + pillsTotalHeight + coordsHeight;
  let curY = canvas.height - pad - totalStampHeight;

  // Cabecera: Hora grande | divisor vertical | Fecha corta + día
  const timeText = latestData.shortTime || latestData.time.slice(0, 5);
  const dateText = latestData.dateShort || latestData.date;
  const weekdayText = latestData.weekday || '';

  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
  ctx.shadowBlur = Math.round(10 * scale);

  ctx.font = `500 ${timeFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(timeText, pad, curY);
  const timeWidth = ctx.measureText(timeText).width;

  const dividerX = pad + timeWidth + Math.round(22 * scale);
  const dividerW = Math.max(3, Math.round(4 * scale));
  const dividerY = curY + Math.round(6 * scale);
  const dividerH = Math.max(24, headerHeight - Math.round(12 * scale));

  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillRect(dividerX, dividerY, dividerW, dividerH);

  const textColX = dividerX + Math.round(20 * scale);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
  ctx.shadowBlur = Math.round(8 * scale);

  ctx.font = `600 ${dateFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(dateText, textColX, curY + Math.round(4 * scale));

  ctx.font = `400 ${dateFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText(weekdayText, textColX, curY + Math.round(42 * scale));
  ctx.shadowBlur = 0;

  curY += headerHeight + gap;

  // Franjas oscuras semitransparentes (nota y dirección)
  wrappedPills.forEach((pill, index) => {
    drawRoundedRect(ctx, pad, curY, pill.boxWidth, pill.boxHeight, pillRadius);
    ctx.fillStyle = 'rgba(20, 20, 22, 0.56)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.stroke();

    const isNotePill = Boolean(note) && index === 0;
    ctx.fillStyle = isNotePill ? '#ffd166' : '#f5f5f7';
    ctx.font = `${isNotePill ? 600 : 400} ${pillFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

    let lineY = curY + pillPadY;
    pill.lines.forEach((line) => {
      ctx.fillText(line, pad + pillPadX, lineY);
      lineY += pillLineHeight;
    });

    curY += pill.boxHeight + lineGap;
  });

  // Coordenadas
  if (coordsText) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.font = `${coordsFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillText(coordsText, pad + Math.round(4 * scale), curY);
  }
  ctx.restore();

  // Marca de agua redondeada en la esquina superior derecha
  const wmText = '@HenryApp :)';
  const wmFontSize = Math.round(18 * scale);
  const wmPadX = Math.round(14 * scale);
  const wmPadY = Math.round(8 * scale);

  ctx.save();
  ctx.font = `600 ${wmFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const wmWidth = ctx.measureText(wmText).width;
  const wmBoxW = wmWidth + wmPadX * 2;
  const wmBoxH = wmFontSize + wmPadY * 2;
  const wmX = canvas.width - wmBoxW - pad;
  const wmY = pad;
  const wmRadius = Math.round(12 * scale);

  drawRoundedRect(ctx, wmX, wmY, wmBoxW, wmBoxH, wmRadius);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 15, 16, 0.92)';
  ctx.textBaseline = 'middle';
  ctx.fillText(wmText, wmX + wmPadX, wmY + wmBoxH / 2);
  ctx.restore();

  capturedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
  previewImg.src = capturedDataUrl;
  previewModal.classList.add('active');
}

// 5. Compartir, descargar foto y eventos de interfaz
async function sharePhoto() {
  if (!capturedDataUrl) return;

  try {
    const res = await fetch(capturedDataUrl);
    const blob = await res.blob();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = new File([blob], `foto-sello-${stamp}.jpg`, { type: 'image/jpeg' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: 'Foto con sello - Camerapp',
        text: noteInput.value.trim() || ''
      });
    } else {
      const link = document.createElement('a');
      link.href = capturedDataUrl;
      link.download = file.name;
      link.click();
    }
  } catch (err) {
    if (err && err.name !== 'AbortError') {
      alert('No se pudo compartir la imagen en este navegador. Usa el botón Descargar.');
    }
  }
}

if (btnShare) {
  btnShare.addEventListener('click', sharePhoto);
}

document.getElementById('btnDownload').addEventListener('click', () => {
  const link = document.createElement('a');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  link.href = capturedDataUrl;
  link.download = `foto-sello-${stamp}.jpg`;
  link.click();
});

document.getElementById('btnRetake').addEventListener('click', () => {
  previewModal.classList.remove('active');
});

document.getElementById('btnCapture').addEventListener('click', capturePhoto);
document.getElementById('btnRefreshGps').addEventListener('click', fetchLocation);
document.getElementById('btnSwitch').addEventListener('click', () => {
  facingMode = facingMode === 'environment' ? 'user' : 'environment';
  startCamera();
});

// Arrancar al cargar la página
startCamera();
fetchLocation();
