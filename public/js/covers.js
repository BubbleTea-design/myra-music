(function(){
  // Simple deterministic cover generator - client-side only
  function initials(text) {
    const t = (text || '').replace(/\[.*?\]/g,'').trim();
    if (!t) return '♫';
    const parts = t.split(/\s|_|-+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0,2).toUpperCase();
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
    return h;
  }

  function colorsFor(seed) {
    const a = seed & 0xFF;
    const b = (seed >>> 8) & 0xFF;
    const c = (seed >>> 16) & 0xFF;
    const h1 = Math.floor((a / 255) * 360);
    const h2 = (h1 + 30 + Math.floor(b / 255 * 90)) % 360;
    const sat = 55 + Math.floor(c / 255 * 30);
    return { h1, h2, sat };
  }

  function generateDataURL(text, size = 512) {
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');

    // rounded background
    const seed = hashSeed(text || '');
    const { h1, h2, sat } = colorsFor(seed);
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, `hsl(${h1} ${sat}% 65%)`);
    g.addColorStop(1, `hsl(${h2} ${Math.max(40, sat - 10)}% 50%)`);

    // draw rounded rect
    const r = Math.floor(size * 0.06);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(size - r, 0);
    ctx.quadraticCurveTo(size, 0, size, r);
    ctx.lineTo(size, size - r);
    ctx.quadraticCurveTo(size, size, size - r, size);
    ctx.lineTo(r, size);
    ctx.quadraticCurveTo(0, size, 0, size - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.fill();

    // subtle textured overlay
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = '#000000ff';
    for (let i = 0; i < 1200; i++) {
      const x = Math.random() * size; const y = Math.random() * size;
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;

    // draw initials
    const textToDraw = initials(text);
    ctx.font = `bold ${Math.floor(size * 0.34)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.fillText(textToDraw, size / 2, size / 2 + (size * 0.02));

    // small accent circle
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(size - Math.floor(size * 0.18), Math.floor(size * 0.18), Math.floor(size * 0.06), 0, Math.PI * 2);
    ctx.fill();

    return canvas.toDataURL('image/png');
  }

  function getCover(song) {
    const key = 'cover:' + song;
    try {
      const cached = localStorage.getItem(key);
      if (cached) return cached;
      const url = generateDataURL(song, 512);
      try { localStorage.setItem(key, url); } catch (e) { /* ignore quota errors */ }
      return url;
    } catch (e) {
      return null;
    }
  }

  // expose
  window.generateCover = getCover;
})();