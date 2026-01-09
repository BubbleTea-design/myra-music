// Full-featured player controller
(function() {
  const audio = document.getElementById('audio');
  const playBtn = document.getElementById('playPause');
  const currentTimeEl = document.getElementById('currentTime');
  const durationEl = document.getElementById('duration');
  const progress = document.getElementById('progress');
  const progressFilled = document.getElementById('progressFilled');
  const progressKnob = document.getElementById('progressKnob');
  const volume = document.getElementById('volume');
  const currentSongEl = document.getElementById('currentSong');
  const thumb = document.getElementById('thumb');

  // small helper to set thumbnail image (prefer generated cover)
  function setThumbFor(song) {
    if (!thumb) return;
    try {
      if (window.generateCover) {
        const url = window.generateCover(song);
        if (thumb.tagName && thumb.tagName.toLowerCase() === 'img') {
          thumb.src = url;
          thumb.alt = song.replace(/\[.*?\]/g, '').trim();
        } else {
          thumb.style.background = `url('${url}') center/cover`;
        }
        return;
      }
    } catch (e) {
      // fallthrough to gradient fallback
    }

    // fallback gradient
    const txt = song || '';
    let hash = 0; for (let i=0;i<txt.length;i++) hash = txt.charCodeAt(i) + ((hash<<5)-hash);
    const h1 = (hash & 0xFF) % 360; const h2 = (h1+40)%360;
    if (thumb.tagName && thumb.tagName.toLowerCase() === 'img') {
      // if it's an <img>, clear src and set background via style
      thumb.src = '';
      thumb.style.background = `linear-gradient(135deg,hsl(${h1} 60% 75%), hsl(${h2} 58% 60%))`;
    } else {
      thumb.style.background = `linear-gradient(135deg,hsl(${h1} 60% 75%), hsl(${h2} 58% 60%))`;
    }
  }

  // Format seconds -> M:SS
  function formatTime(sec) {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  // Update UI when time updates
  function updateProgress() {
    const dur = audio.duration || 0;
    const pct = dur ? (audio.currentTime / dur) * 100 : 0;
    progressFilled.style.width = pct + '%';

    if (progressKnob && progress) {
      // compute pixel position relative to the progress bar and set left
      const progRect = progress.getBoundingClientRect();
      const kRect = progressKnob.getBoundingClientRect();
      const knobW = kRect.width || 16;
      const x = Math.max(0, Math.min(progRect.width, (pct/100) * progRect.width));
      const leftPx = Math.max(0, x - knobW / 2);
      progressKnob.style.left = leftPx + 'px';
    }

    currentTimeEl.textContent = formatTime(audio.currentTime);
  }

  // Seek on click
  progress.addEventListener('click', (e) => {
    const rect = progress.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = x / rect.width;
    if (audio.duration) audio.currentTime = pct * audio.duration;
  });

  // Play/pause (instant UI feedback + fallback to queue/library)
  function togglePlay() {
    if (!audio) return;
    if (audio.paused) {
      // optimistic UI update
      playBtn.textContent = '⏸';
      playBtn.setAttribute('aria-label','Pause');

      // if no source, try to start from queue or library
      if (!audio.src || audio.src === '') {
        const started = playNextFromQueue();
        if (!started) {
          if (window.songs && window.songs.length) {
            const s = window.songs[0];
            const card = document.querySelector(`.song-card[data-src="${s}"]`);
            if (card) play(s, card); else play(s);
          } else {
            // nothing to play, revert UI
            playBtn.textContent = '▶';
            playBtn.setAttribute('aria-label','Play');
          }
        }
        return;
      }

      audio.play().catch(() => { // if play failed, revert UI
        playBtn.textContent = '▶';
        playBtn.setAttribute('aria-label','Play');
      });
    } else {
      audio.pause();
    }
  }
  playBtn.addEventListener('click', togglePlay);

  // Update play button icon from audio events
  audio.addEventListener('play', () => { playBtn.textContent = '⏸'; playBtn.setAttribute('aria-label','Pause');
    const inner = document.querySelector('.player-inner'); if (inner) inner.classList.add('visible');
  });
  audio.addEventListener('pause', () => { playBtn.textContent = '▶'; playBtn.setAttribute('aria-label','Play'); });

  audio.addEventListener('loadedmetadata', () => {
    durationEl.textContent = formatTime(audio.duration);
    updateProgress();
    // ensure knob appears at start
    if (progressKnob && progress) {
      const kRect = progressKnob.getBoundingClientRect();
      progressKnob.style.left = -(kRect.width||16)/2 + 'px';
    }
  });

  // Update duration once metadata is loaded
  audio.addEventListener('loadedmetadata', () => {
    durationEl.textContent = formatTime(audio.duration);
    updateProgress();
  });

  audio.addEventListener('timeupdate', updateProgress);

  // Volume control
  volume.addEventListener('input', () => { audio.volume = Number(volume.value); });

  // queue data structure
  let queue = [];
  let shuffle = localStorage.getItem('shuffle') === '1';

  const QUEUE_KEY = 'playerQueue';
  function saveQueue(){
    try{ localStorage.setItem(QUEUE_KEY, JSON.stringify(queue)); }catch(e){}
  }
  function loadQueue(){
    try{
      const v = localStorage.getItem(QUEUE_KEY);
      if (!v) return;
      const parsed = JSON.parse(v);
      if (Array.isArray(parsed)) queue = parsed;
    }catch(e){ queue = []; }
  }

  // load persisted queue at startup
  document.addEventListener('DOMContentLoaded', () => { loadQueue(); renderQueue(); });

  function renderQueue() {
    const panel = document.getElementById('queuePanel');
    const list = document.getElementById('queueList');
    if (!list) return;
    list.innerHTML = '';
    queue.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'queue-item';
      row.setAttribute('role','listitem');
      row.setAttribute('draggable','true');
      row.dataset.index = idx;

      const img = document.createElement('img');
      img.className = 'q-cover';
      img.alt = item.meta && item.meta.title ? item.meta.title : item.song;
      try { img.src = window.generateCover ? window.generateCover(item.song) : ''; } catch(e){}

      const meta = document.createElement('div'); meta.className = 'q-meta';
      const t = document.createElement('div'); t.className = 'q-title'; t.textContent = (item.meta && item.meta.title) ? item.meta.title : item.song;
      const a = document.createElement('div'); a.className = 'q-artist'; a.textContent = (item.meta && item.meta.artist) ? item.meta.artist : '';
      meta.appendChild(t); meta.appendChild(a);

      const actions = document.createElement('div'); actions.className = 'q-actions';
      const playNow = document.createElement('button'); playNow.textContent = '▶'; playNow.title = 'Play now';
      playNow.addEventListener('click', () => {
        // play immediately
        play(item.song);
        queue.splice(idx,1);
        saveQueue();
        renderQueue();
        if (panel) panel.setAttribute('aria-hidden','true');
      });
      const removeBtn = document.createElement('button'); removeBtn.textContent = '✕'; removeBtn.title = 'Remove';
      removeBtn.addEventListener('click', () => { queue.splice(idx,1); saveQueue(); renderQueue(); });

      actions.appendChild(playNow); actions.appendChild(removeBtn);

      // drag handlers
      row.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', String(idx));
        row.classList.add('dragging');
        row.setAttribute('aria-grabbed','true');
      });
      row.addEventListener('dragend', (e) => { row.classList.remove('dragging'); row.removeAttribute('aria-grabbed'); });
      row.addEventListener('dragover', (e) => { e.preventDefault(); });
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        const src = Number(e.dataTransfer.getData('text/plain'));
        const dest = Number(row.dataset.index);
        if (!Number.isFinite(src) || !Number.isFinite(dest)) return;
        if (src === dest) return;
        const item = queue.splice(src,1)[0];
        queue.splice(dest,0,item);
        saveQueue();
        renderQueue();
      });

      row.appendChild(img); row.appendChild(meta); row.appendChild(actions);
      list.appendChild(row);
    });
  }

  window.enqueue = function(song, meta){
    queue.push({ song, meta });
    saveQueue();
    renderQueue();
    // auto-open panel briefly
    const pan = document.getElementById('queuePanel'); if (pan) pan.setAttribute('aria-hidden','false');
    // toast
    try { showToast(`${meta && meta.title ? meta.title : song} added to queue`); } catch(e){}
  };

  function playNextFromQueue() {
    // If there are queued tracks, choose according to shuffle flag
    if (queue.length > 0) {
      let idx = 0;
      if (shuffle) idx = Math.floor(Math.random() * queue.length);
      const item = queue.splice(idx,1)[0];
      renderQueue();
      // try to find a card element for metadata
      const card = document.querySelector(`.song-card[data-src="${item.song}"]`);
      if (card) play(item.song, card); else play(item.song);
      return true;
    }

    // If queue empty and shuffle is on, try to play a random song from library
    if (shuffle && window.songs && window.songs.length) {
      const s = window.songs[Math.floor(Math.random() * window.songs.length)];
      const card = document.querySelector(`.song-card[data-src="${s}"]`);
      if (card) play(s, card); else play(s);
      return true;
    }

    return false;
  }

  // When audio ends, play next queued track if any, otherwise clear playing classes
  audio.addEventListener('ended', () => {
    if (!playNextFromQueue()) {
      document.querySelectorAll('.song-card.playing').forEach(c => c.classList.remove('playing'));
      if (currentSongEl) currentSongEl.textContent = 'No song playing';
    }
  });

  // Toast helper
  function showToast(msg, ms = 2200) {
    try {
      const t = document.getElementById('toast');
      if (!t) return;
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(t._timer);
      t._timer = setTimeout(()=>{ t.classList.remove('show'); }, ms);
    } catch(e){}
  }

  // wire up queue panel buttons and shuffle toggle
  document.addEventListener('DOMContentLoaded', () => {
    const qt = document.getElementById('queueToggle');
    const qp = document.getElementById('queuePanel');
    const closeQ = document.getElementById('closeQueue');
    const clearQ = document.getElementById('clearQueue');
    const sb = document.getElementById('shuffleBtn');

    if (qt && qp) qt.addEventListener('click', () => { qp.setAttribute('aria-hidden', qp.getAttribute('aria-hidden') === 'true' ? 'false' : 'true'); renderQueue(); });
    if (closeQ && qp) closeQ.addEventListener('click', () => qp.setAttribute('aria-hidden','true'));
    if (clearQ) clearQ.addEventListener('click', () => { queue = []; saveQueue(); renderQueue(); });

    if (sb) {
      sb.setAttribute('aria-pressed', shuffle ? 'true' : 'false');
      if (shuffle) {
        sb.classList.add('active'); sb.classList.remove('crossed'); sb.title = 'Shuffle: On';
      } else {
        sb.classList.add('crossed'); sb.classList.remove('active'); sb.title = 'Shuffle: Off';
      }
      sb.addEventListener('click', () => {
        shuffle = !shuffle;
        localStorage.setItem('shuffle', shuffle ? '1' : '0');
        sb.setAttribute('aria-pressed', shuffle ? 'true' : 'false');
        sb.classList.toggle('active', shuffle);
        sb.classList.toggle('crossed', !shuffle);
        sb.title = shuffle ? 'Shuffle: On' : 'Shuffle: Off';
        // notify user
        try { showToast(shuffle ? 'Shuffle enabled' : 'Shuffle disabled'); } catch (e) {}
      });
    }

    // also restore persisted queue on DOM ready
    loadQueue();
    renderQueue();
  });

  // Exposed play function used by playlist cards
  // simple filename parser used when no card metadata is available
  function parseFilename(fn) {
    const base = fn.replace(/\.[^/.]+$/, '').replace(/\[.*?\]/g, '').trim();
    if (base.includes(' - ')) {
      const [a, ...rest] = base.split(' - ');
      const artist = a.trim();
      const title = rest.join(' - ').trim();
      return { title, artist };
    }
    if (base.includes('_')) {
      const parts = base.split('_');
      const artist = parts[0].trim();
      const title = parts.slice(1).join(' ').trim();
      return { title, artist };
    }
    return { title: base, artist: '' };
  }

  window.play = function(song, card) {
    audio.src = '/music/' + song;
    audio.play().catch(() => {/* ignore play errors in some browsers */});

    // determine title/artist
    let title = song.replace(/\[.*?\]/g, '').replace(/\.[^/.]+$/, '').trim();
    let artist = '';
    if (card && card.dataset.title) { title = card.dataset.title; artist = card.dataset.artist || ''; }
    else {
      const parsed = parseFilename(song);
      title = parsed.title || title;
      artist = parsed.artist || '';
    }

    if (currentSongEl) {
      currentSongEl.textContent = artist ? (title + ' — ' + artist) : title;
      currentSongEl.setAttribute('title', currentSongEl.textContent);
    }

    // set thumbnail faux art
    setThumbFor(song);

    // animate visible
    const inner = document.querySelector('.player-inner'); if (inner) inner.classList.add('visible');

    // update playing classes
    document.querySelectorAll('.song-card.playing').forEach(c => { if (c !== card) c.classList.remove('playing'); });
    if (card) card.classList.add('playing');
  };
})();
