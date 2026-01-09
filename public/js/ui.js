document.querySelectorAll(".sidebar nav a").forEach(a => {
  a.onclick = () => {
    document.querySelectorAll(".sidebar nav a")
      .forEach(x => x.classList.remove("active"));
    a.classList.add("active");
  };
});

/* Position the fixed player horizontally centered relative to the .app-container */
(function() {
  const player = document.querySelector('.player');
  const app = document.querySelector('.app-container');
  if (!player || !app) return;

  function positionPlayer() {
    const rect = app.getBoundingClientRect();
    const playerInner = player.querySelector('.player-inner');

    // If user has manually positioned the player, respect stored position on wide screens
    if (window.innerWidth > 920 && localStorage.getItem('playerManualLeft')) {
      // applyStoredPosition is defined later and hoisted; call it to apply stored left
      applyStoredPosition();
      return;
    }

    // On narrow viewports, center the player over the viewport
    if (window.innerWidth <= 920) {
      player.style.left = '50%';
      player.style.right = '0';
      player.style.transform = 'translateX(-50%)';
      player.removeAttribute('data-anchored');
      if (playerInner) playerInner.style.width = '';
      player.dataset.mode = 'full-width';
      return;
    }

    // Switch to full-width footer on wide screens by default
    player.style.left = '0';
    player.style.right = '0';
    player.style.transform = 'none';
    player.dataset.mode = 'full-width';
    player.setAttribute('data-anchored', 'full-width');

    // Ensure player-inner has more flexible width when in full-width mode
    if (playerInner) {
      playerInner.style.width = '';
    }
  }

  // Debounced resize handler
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(positionPlayer, 80);
  });

  // Observe app size changes (if available)
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => positionPlayer());
    ro.observe(app);
  }

  // Position once DOM is ready and run immediately
  document.addEventListener('DOMContentLoaded', positionPlayer);
  positionPlayer();

  // --- Drag-to-move behavior (desktop) ---
  const handle = document.getElementById('playerHandle');
  const storageKey = 'playerManualLeft';

  function applyStoredPosition() {
    const val = localStorage.getItem(storageKey);
    if (val && window.innerWidth > 920) {
      player.style.left = val + 'px';
      player.style.transform = 'none';
      player.setAttribute('data-anchored', 'manual');
      const playerInner = player.querySelector('.player-inner');
      if (playerInner) playerInner.style.width = '420px';
      return true;
    }
    return false;
  }

  // prefer stored position if available
  applyStoredPosition();

  if (handle && window.PointerEvent) {
    let dragging = false;
    let startX = 0;
    let startLeft = 0;

    handle.addEventListener('pointerdown', (e) => {
      if (window.innerWidth <= 920) return; // disable on small screens
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      dragging = true;
      startX = e.clientX;
      startLeft = parseFloat(player.style.left) || player.getBoundingClientRect().left;
      handle.style.cursor = 'grabbing';

      function onPointerMove(ev) {
        if (!dragging) return;
        const dx = ev.clientX - startX;
        const innerW = (player.querySelector('.player-inner') || {}).getBoundingClientRect().width || 420;
        const minLeft = 8 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-left')) || 0);
        const maxLeft = window.innerWidth - innerW - 8 - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-right')) || 0);
        let newLeft = startLeft + dx;
        newLeft = Math.min(Math.max(newLeft, minLeft), maxLeft);
        player.style.left = newLeft + 'px';
        player.style.transform = 'none';
      }

      function onPointerUp(ev) {
        if (!dragging) return;
        dragging = false;
        handle.style.cursor = 'grab';
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        const leftPx = parseFloat(player.style.left);
        if (!isNaN(leftPx)) {
          localStorage.setItem(storageKey, leftPx);
          player.setAttribute('data-anchored', 'manual');
        }
      }

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
    });

    // double-click handle to clear stored position and re-anchor
    handle.addEventListener('dblclick', (e) => {
      localStorage.removeItem(storageKey);
      positionPlayer();
    });
  }
})();
// Mobile sidebar toggle
document.addEventListener('DOMContentLoaded', () => {
  const menuBtn = document.getElementById('menuToggle');
  const sidebar = document.querySelector('.sidebar');
  const backdrop = document.getElementById('backdrop');

  if (!menuBtn || !sidebar || !backdrop) return;

  function openSidebar() {
    sidebar.classList.add('open');
    backdrop.classList.add('visible');
    document.body.style.overflow = 'hidden';
  }
  function closeSidebar() {
    sidebar.classList.remove('open');
    backdrop.classList.remove('visible');
    document.body.style.overflow = '';
  }

  menuBtn.addEventListener('click', (e) => {
    if (sidebar.classList.contains('open')) closeSidebar();
    else openSidebar();
  });

  backdrop.addEventListener('click', closeSidebar);

  // close on resize > 640
  window.addEventListener('resize', () => {
    if (window.innerWidth > 640) closeSidebar();
  });

  // allow swipe left to close
  let startX = 0;
  sidebar.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; });
  sidebar.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    if (dx < -50) closeSidebar();
  });
});