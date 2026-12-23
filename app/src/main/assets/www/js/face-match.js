/* ---- Nexora face matching (Live Selfie <-> faces saved in Admin Panel > 9. Face Verification) ----
   Offline: assets/js/face/face-api.js + assets/js/face/models (loaded only when first needed).
   Needs http(s) or localhost (browsers block loading model files from file://). */
window.NX_FM = (function () {
  const KEY = 'nxFaces_v1', ON = 'nxFaceOn_v1';
  const TH = 0.5;                       // distance below this = same person (lower = stricter)
  const BASE = 'assets/js/face/';
  let loading = null;

  function ready() {
    if (loading) return loading;
    loading = new Promise((res, rej) => {
      const go = () => {
        const f = window.faceapi;
        Promise.resolve()
          .then(() => f.tf.setBackend('webgl').catch(() => f.tf.setBackend('cpu')))
          .then(() => f.tf.ready())
          .then(() => Promise.all([
            f.nets.tinyFaceDetector.loadFromUri(BASE + 'models'),
            f.nets.faceLandmark68TinyNet.loadFromUri(BASE + 'models'),
            f.nets.faceRecognitionNet.loadFromUri(BASE + 'models')
          ]))
          .then(() => res(true), rej);
      };
      if (window.faceapi) return go();
      const s = document.createElement('script');
      s.src = BASE + 'face-api.js'; s.onload = go; s.onerror = () => rej(new Error('face-api load failed'));
      document.head.appendChild(s);
    }).catch(e => { loading = null; throw e; });
    return loading;
  }

  const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const save = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } };
  const enabled = () => { try { return localStorage.getItem(ON) !== '0'; } catch (e) { return true; } };
  const setEnabled = v => { try { localStorage.setItem(ON, v ? '1' : '0'); } catch (e) {} };
  const active = () => enabled() && load().length > 0;

  // one face (the clearest one) in a <video> / <img> / <canvas> -> {d: Float32Array(128), thumb: dataURL} or null
  async function describe(src) {
    await ready();
    const f = window.faceapi;
    const det = await f.detectSingleFace(src, new f.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 })).withFaceLandmarks(true).withFaceDescriptor();
    if (!det) return null;
    const b = det.detection.box, sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
    const side = Math.max(b.width, b.height) * 1.5, cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const x0 = Math.max(0, cx - side / 2), y0 = Math.max(0, cy - side / 2), s = Math.min(side, sw - x0, sh - y0);
    const c = document.createElement('canvas'); c.width = c.height = 96;
    c.getContext('2d').drawImage(src, x0, y0, s, s, 0, 0, 96, 96);
    return { d: det.descriptor, thumb: c.toDataURL('image/jpeg', 0.72) };
  }

  const dist = (a, b) => { let t = 0; for (let i = 0; i < a.length; i++) { const x = a[i] - b[i]; t += x * x; } return Math.sqrt(t); };

  function best(d) {
    let m = null;
    load().forEach(r => { const x = dist(d, r.d); if (!m || x < m.dist) m = { dist: x, id: r.id, name: r.name }; });
    return m;
  }

  // status: off (nothing to check) | ok | nomatch | noface | error
  async function verify(src, tries) {
    if (!active()) return { status: 'off' };
    try {
      let r = null;
      for (let i = 0; i < (tries || 3) && !r; i++) { r = await describe(src); if (!r) await new Promise(z => setTimeout(z, 250)); }
      if (!r) return { status: 'noface' };
      const m = best(r.d);
      return m.dist < TH ? { status: 'ok', dist: m.dist, name: m.name } : { status: 'nomatch', dist: m.dist };
    } catch (e) { return { status: 'error', error: String(e && e.message || e) }; }
  }

  function add(name, r) {
    const a = load();
    a.push({ id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name || 'Face ' + (a.length + 1), thumb: r.thumb, d: Array.from(r.d, v => +v.toFixed(5)), t: Date.now() });
    return save(a);
  }
  const remove = id => save(load().filter(r => r.id !== id));
  const rename = (id, name) => { const a = load(); const r = a.find(x => x.id === id); if (r) { r.name = name; save(a); } };

  return { TH, ready, describe, verify, load, add, remove, rename, enabled, setEnabled, active, dist };
})();
