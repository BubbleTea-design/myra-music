fetch("/songs")
  .then(res => res.json())
  .then(songs => {
    // expose list of songs for player shuffle fallback
    window.songs = songs || [];

    const playlist = document.getElementById("playlist");
    playlist.innerHTML = "";

    songs.forEach(song => {
      const card = document.createElement("div");
      card.className = "song-card";
      card.setAttribute('role','button');
      card.tabIndex = 0;
      card.dataset.src = song;

      const title = document.createElement("div");
      title.className = "song-title";
      // derive title/artist and show title only on the card
      const cleanTitle = song.replace(/\[.*?\]/g, "").trim();
      // parsing will be done later into meta; default to cleaned filename
      title.textContent = cleanTitle;

      // derive artist/title from filename when possible
      function parseFilename(fn) {
        const base = fn.replace(/\.[^/.]+$/, '');
        let title = base;
        let artist = 'Local Artist';
        if (base.includes(' - ')) {
          const [a, b, ...rest] = base.split(' - ');
          artist = a.trim();
          title = (b + (rest.length ? ' - ' + rest.join(' - ') : '')).trim();
        } else if (base.includes('_')) {
          const parts = base.split('_');
          artist = parts[0].trim();
          title = parts.slice(1).join(' ').trim();
        } else {
          title = base.trim();
        }
        return { title, artist };
      }

      const meta = parseFilename(song);

      // show parsed title on the card
      title.textContent = meta.title;

      const playOverlay = document.createElement('div');
      playOverlay.className = 'play-overlay';
      playOverlay.innerHTML = '▶';

      const artist = document.createElement("div");
      artist.className = "song-artist";
      artist.textContent = meta.artist;

      // generated cover
      const cover = document.createElement('img');
      cover.className = 'cover';
      cover.alt = meta.title + ' — ' + meta.artist;
      // if generator loaded, use it
      try { if (window.generateCover) cover.src = window.generateCover(song); } catch (e) { /* ignore */ }

      // try to read embedded tags (artist/contributing) from the file URL and update card when available
      (async function(){
        try {
          const tags = await window.readAudioTagsFromUrl('/music/' + song);
          if (tags) {
            // prefer explicit contributing field if present
            const contributing = tags.contributing || tags.artist || '';
            if (contributing) {
              card.dataset.artist = contributing;
              artist.textContent = contributing;
              cover.alt = meta.title + ' — ' + contributing;
            }
            if (tags.title && tags.title !== meta.title) {
              card.dataset.title = tags.title;
              title.textContent = tags.title;
            }
          }
        } catch(e){}
      })();

      // queue button
      const queueBtn = document.createElement('button');
      queueBtn.className = 'queue-btn';
      queueBtn.title = 'Add to queue';
      queueBtn.innerHTML = '+';
      queueBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        try { window.enqueue(song, { title: meta.title, artist: meta.artist }); } catch (err) { /* ignore */ }
      });

      card.dataset.title = meta.title;
      card.dataset.artist = meta.artist;

      card.appendChild(playOverlay);
      card.appendChild(queueBtn);
      card.appendChild(cover);
      card.appendChild(title);
      card.appendChild(artist);

      function doPlay() {
        // remove playing class from other cards
        document.querySelectorAll('.song-card.playing').forEach(c => c.classList.remove('playing'));
        card.classList.add('playing');
        play(song, card);
      }

      card.addEventListener('click', doPlay);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doPlay(); }
      });

      playlist.appendChild(card);
    });

    // --- Search UI ---
    function escapeRegExp(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

    function setupSearch(){
      const input = document.getElementById('searchInput');
      const btn = document.getElementById('searchBtn');
      if (!input) return;
      let timer;
      function doFilter(){
        const q = input.value.trim();
        const ql = q.toLowerCase();
        document.querySelectorAll('.song-card').forEach(card=>{
          const t = (card.dataset.title||'');
          const a = (card.dataset.artist||'');
          const match = !q || t.toLowerCase().includes(ql) || a.toLowerCase().includes(ql);
          card.style.display = match ? '' : 'none';
          const titleEl = card.querySelector('.song-title');
          const orig = titleEl.dataset.orig || titleEl.textContent;
          if (!titleEl.dataset.orig) titleEl.dataset.orig = orig;
          if (q && t.toLowerCase().includes(ql)){
            const rx = new RegExp('('+escapeRegExp(q)+')','ig');
            titleEl.innerHTML = orig.replace(rx,'<mark>$1</mark>');
          } else {
            titleEl.innerHTML = orig;
          }
        });
      }
      input.addEventListener('input', ()=>{ clearTimeout(timer); timer=setTimeout(doFilter,200);} );
      input.addEventListener('keydown', (e)=>{ if (e.key === 'Enter'){ e.preventDefault(); doFilter(); const first = document.querySelector('.song-card:not([style*="display: none"])'); if (first) first.focus(); }});
      if (btn) btn.addEventListener('click', ()=>{ input.focus(); doFilter(); });
    }

    setupSearch();
  });

// --- Upload multiple files (client-side handler) ---
document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.upload-box');
  if (!form) return;
  const input = document.getElementById('songInput');
  const list = document.getElementById('uploadList');
  const submitBtn = form.querySelector('button[type="submit"]');

  function showToastLocal(msg, ms = 2200) {
    const t = document.getElementById('toast');
    if (!t) { console.log('Toast:', msg); return; }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.classList.remove('show'); }, ms);
  }

  function escapeHtml(s){ return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }

  if (input) {
    input.addEventListener('change', async () => {
      if (!list) return;
      const files = Array.from(input.files || []);
      if (!files.length) { list.innerHTML = ''; return; }

      // for each file try to read metadata
      const rows = await Promise.all(files.map(async (f) => {
        try {
          const tags = await (window.readAudioTagsFromFile ? window.readAudioTagsFromFile(f) : null);
          const artist = (tags && (tags.contributing || tags.artist)) ? (tags.contributing || tags.artist) : '';
          const title = (tags && tags.title) ? tags.title : f.name;
          return '<div class="file-item">' + escapeHtml(title) + (artist ? ' — ' + escapeHtml(artist) : '') + '</div>';
        } catch(e){ return '<div class="file-item">' + escapeHtml(f.name) + '</div>'; }
      }));

      list.innerHTML = '<div class="file-count">' + files.length + ' file(s) selected</div>' + rows.join('');
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input) return;
    const files = input.files;
    if (!files || files.length === 0) return showToastLocal('No files selected');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Uploading...'; }

    const promises = Array.from(files).map(f => {
      const fd = new FormData(); fd.append('song', f);
      return fetch('/upload', { method: 'POST', body: fd }).then(r => ({ ok: r.ok, status: r.status })).catch(() => ({ ok: false }));
    });

    const results = await Promise.all(promises);
    const ok = results.filter(r => r && r.ok).length;
    const failed = results.length - ok;
    showToastLocal(`${ok} uploaded. ${failed} failed.`);

    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'UPLOAD'; }
    input.value = '';
    if (list) list.innerHTML = '';

    if (ok) {
      // reload to refresh playlist (simplest approach)
      location.reload();
    }
  });
});

