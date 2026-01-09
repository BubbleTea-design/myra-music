/* Theme toggle script */
(function() {
  const btn = document.getElementById('themeToggle');
  if (!btn) return; // no toggle on this page

  // Check stored preference, otherwise use system preference
  const stored = localStorage.getItem('theme');
  const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
  const initial = stored || (prefersLight ? 'light' : 'dark');

  function applyTheme(theme) {
    document.body.classList.toggle('light', theme === 'light');
    btn.textContent = theme === 'light' ? '🌞' : '🌙';
  }

  applyTheme(initial);
  localStorage.setItem('theme', initial);

  btn.addEventListener('click', () => {
    const newTheme = document.body.classList.contains('light') ? 'dark' : 'light';
    applyTheme(newTheme);
    localStorage.setItem('theme', newTheme);
  });
})();
