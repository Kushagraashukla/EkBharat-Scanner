'use strict';
const $ = id => document.getElementById(id);
let stream = null, timer = null, lastSent = '', lastAt = 0;

// ---- tabs
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  for (const s of ['scan', 'make', 'link']) $(s).hidden = s !== b.dataset.tab;
  if (b.dataset.tab !== 'scan') stopCam();
});

// ---- connection to the INDA computer over Bluetooth LE (no network): the PC advertises one write-only service
const SERVICE = '8f6f1b00-4e0a-4d1e-9c3b-3a7d5e1c0001', CHAR = '8f6f1b00-4e0a-4d1e-9c3b-3a7d5e1c0002';
let device = null, channel = null;
function say(el, text, kind) { el.textContent = text; el.className = 'msg ' + (kind || ''); }
function setState() { const on = !!channel; $('connectBtn').hidden = on; $('state').textContent = on ? 'Connected' : 'Not connected'; $('state').classList.toggle('ok', on); }

async function open() {
  if (!device.gatt.connected) {
    const server = await device.gatt.connect();
    channel = await (await server.getPrimaryService(SERVICE)).getCharacteristic(CHAR);
  }
  setState();
}
async function pair() {
  if (!navigator.bluetooth) return say($('linkMsg'), 'This browser has no Bluetooth. Use Chrome on Android.', 'bad');
  say($('linkMsg'), 'Looking for the INDA computer…');
  try {
    device = await navigator.bluetooth.requestDevice({ filters: [{ services: [SERVICE] }] });
    device.addEventListener('gattserverdisconnected', () => { channel = null; setState(); say($('linkMsg'), 'Disconnected. Connect again.', 'bad'); });
    await open(); say($('linkMsg'), 'Connected to ' + (device.name || 'the INDA computer') + '.', 'ok');
  } catch (e) { channel = null; setState(); const m = e.name === 'NotFoundError' ? 'No computer found. Is INDA open and signed in on the computer, with Bluetooth on?' : 'Could not connect: ' + e.message; say($('linkMsg'), m, 'bad'); say($('scanMsg'), m, 'bad'); }
}
$('pair').onclick = pair;
$('connectBtn').onclick = async () => { await pair(); if (channel) say($('scanMsg'), 'Connected. Scan a barcode.', 'ok'); };
$('unpair').onclick = () => { device?.gatt.disconnect(); channel = null; setState(); say($('linkMsg'), 'Disconnected.'); };

// ---- scan: the camera reads Code 128 and the Asset ID is handed to INDA, whose desktop app opens that weapon
async function send(code) {
  code = code.trim(); if (!code) return;
  if (code === lastSent && Date.now() - lastAt < 4000) return; // the same barcode held in view
  lastSent = code; lastAt = Date.now();
  try {
    if (device && !channel) await open(); // quietly reconnect after a drop
    if (!channel) throw new Error('Connect to the INDA computer first (press Connect).');
    await channel.writeValueWithResponse(new TextEncoder().encode(code));
    say($('scanMsg'), 'Sent ' + code + '. It opens on the INDA screen.', 'ok'); navigator.vibrate?.(60);
  } catch (e) { say($('scanMsg'), e.message.includes('Connect') ? e.message : 'Not sent: ' + e.message, 'bad'); }
}
$('manual').onsubmit = e => { e.preventDefault(); send($('manualId').value); $('manualId').value = ''; };

function stopCam() { clearInterval(timer); stream?.getTracks().forEach(t => t.stop()); stream = null; $('camBtn').textContent = 'Start camera'; }
$('camBtn').onclick = async () => {
  if (stream) return stopCam();
  if (!('BarcodeDetector' in window)) return say($('scanMsg'), 'This browser cannot scan. Use Chrome on Android, or type the Asset ID.', 'bad');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    $('cam').srcObject = stream; await $('cam').play(); $('camBtn').textContent = 'Stop camera';
    const det = new BarcodeDetector({ formats: ['code_128'] });
    timer = setInterval(async () => { try { const f = await det.detect($('cam')); if (f[0]) send(f[0].rawValue); } catch { } }, 250);
  } catch { say($('scanMsg'), 'Camera not available. Allow camera access.', 'bad'); }
};

// ---- generate: Code 128 labels that INDA's scanner page reads (same encoding as INDA's own printed barcodes)
function make() {
  const ids = [...new Set($('ids').value.split('\n').map(s => s.trim()).filter(Boolean))];
  $('labels').replaceChildren(...ids.map(id => {
    const d = document.createElement('div'); d.className = 'lbl';
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    try { JsBarcode(s, id, { format: 'CODE128', width: 2, height: 70, margin: 6, fontSize: 14, displayValue: true }); } catch { d.textContent = 'Cannot encode ' + id; return d; }
    d.append(s); return d;
  }));
}
$('makeBtn').onclick = make;
$('printBtn').onclick = () => { make(); window.print(); };

setState();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
