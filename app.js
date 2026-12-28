const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const uiTime = document.getElementById('uiTime');
const uiDate = document.getElementById('uiDate');
const uiAddress = document.getElementById('uiAddress');
const uiCoords = document.getElementById('uiCoords');
const uiNote = document.getElementById('uiNote');
const noteInput = document.getElementById('noteInput');

const previewModal = document.getElementById('previewModal');
const previewImg = document.getElementById('previewImg');

let currentStream = null;
let facingMode = 'environment'; // 'environment' = trasera, 'user' = frontal
let latestData = {
  time: '',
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

// 1. Reloj en vivo
function updateClock() {
  const now = new Date();
  latestData.time = now.toLocaleTimeString('es-PE', { hour12: false });

  const rawDate = now.toLocaleDateString('es-PE', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Formatea "domingo, 27 de diciembre de 2026" -> "Domingo, 27 de Diciembre de 2026"
  latestData.date = rawDate
    .replace(/^([^\s,]+)/, (match) => capitalizeWord(match))
    .replace(/\bde\s+([a-záéíóúñ]+)/i, (_, month) => `de ${capitalizeWord(month)}`);

  uiTime.textContent = latestData.time;
  uiDate.textContent = latestData.date;
  uiNote.textContent = noteInput.value.trim() ? `📝 ${noteInput.value.trim()}` : '';
}

setInterval(updateClock, 1000);
updateClock();
noteInput.addEventListener('input', updateClock);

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

  const scale = Math.max(canvas.width / 1080, 0.8);
  const pad = Math.round(28 * scale);
  const fontLarge = Math.round(48 * scale);
  const fontNormal = Math.round(26 * scale);
  const lineHeight = Math.round(36 * scale);

  const note = noteInput.value.trim();
  const lines = [
    latestData.date,
    `📍 ${latestData.address}`
  ];
  if (latestData.coords) lines.push(latestData.coords);

  ctx.font = `${fontNormal}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const maxTextWidth = canvas.width - pad * 3.5;
  const wrappedLines = [];

  lines.forEach((line) => {
    const words = line.split(' ');
    let current = '';
    words.forEach((word) => {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxTextWidth && current) {
        wrappedLines.push(current);
        current = word;
      } else {
        current = test;
      }
    });
    if (current) wrappedLines.push(current);
  });

  const wrappedNoteLines = [];
  if (note) {
    const noteText = `📝 ${note}`;
    const words = noteText.split(' ');
    let current = '';
    words.forEach((word) => {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxTextWidth && current) {
        wrappedNoteLines.push(current);
        current = word;
      } else {
        current = test;
      }
    });
    if (current) wrappedNoteLines.push(current);
  }

  const totalLines = wrappedLines.length + wrappedNoteLines.length;
  const boxHeight = pad * 2 + fontLarge + Math.round(16 * scale) + totalLines * lineHeight;
  const boxY = canvas.height - boxHeight - pad;
  const boxWidth = canvas.width - pad * 2;
  const boxRadius = Math.round(18 * scale);
  const barWidth = Math.round(8 * scale);

  // Recuadro inferior redondeado con barra lateral ámbar recortada
  ctx.save();
  drawRoundedRect(ctx, pad, boxY, boxWidth, boxHeight, boxRadius);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fill();

  ctx.clip();
  ctx.fillStyle = '#ffb700';
  ctx.fillRect(pad, boxY, barWidth, boxHeight);
  ctx.restore();

  // Hora grande
  ctx.fillStyle = '#000000';
  ctx.font = `bold ${fontLarge}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillText(
    latestData.time,
    pad + Math.round(24 * scale),
    boxY + pad + fontLarge - Math.round(6 * scale)
  );

  // Fecha, ubicación y coordenadas
  ctx.font = `${fontNormal}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = '#111315';
  let textY = boxY + pad + fontLarge + Math.round(34 * scale);
  wrappedLines.forEach((line) => {
    ctx.fillText(line, pad + Math.round(24 * scale), textY);
    textY += lineHeight;
  });

  // Nota opcional en tono ámbar oscuro para mantener contraste
  if (wrappedNoteLines.length > 0) {
    ctx.font = `600 ${fontNormal}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillStyle = '#8a5a00';
    wrappedNoteLines.forEach((line) => {
      ctx.fillText(line, pad + Math.round(24 * scale), textY);
      textY += lineHeight;
    });
  }

  // Marca de agua redondeada en la esquina superior derecha
  const wmText = 'Desarrollado por: Henry :)';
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

// 5. Descargar foto y eventos de interfaz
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
