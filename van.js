(() => {
  const drive = document.querySelector('[data-van-drive]');
  if (!drive) return;
  const toggle = drive.querySelector('[data-van-toggle]');
  const speed = drive.querySelector('[data-van-speed]');
  const status = drive.querySelector('[data-van-status]');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = preference.matches;
  let fast = false;
  function render() {
    drive.dataset.paused = String(paused);
    drive.dataset.speed = fast ? 'fast' : 'cruise';
    toggle.textContent = paused ? 'Play ▶' : 'Pause Ⅱ';
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'Play truck animation' : 'Pause truck animation');
    speed.textContent = fast ? 'Fast →→' : 'Cruise →';
    speed.setAttribute('aria-pressed', String(fast));
    speed.setAttribute('aria-label', fast ? 'Return to cruise speed' : 'Turn on fast driving');
    status.textContent = paused ? 'Parked for a moment.' : fast ? 'On the move.' : 'Taking the scenic route.';
  }
  toggle.addEventListener('click', () => {
    paused = !paused;
    drive.dataset.userMotion = String(!paused);
    render();
  });
  speed.addEventListener('click', () => {fast = !fast; render();});
  preference.addEventListener('change', event => {
    paused = event.matches;
    drive.dataset.userMotion = 'false';
    render();
  });
  const visibility = () => {drive.dataset.hidden = String(document.hidden);};
  document.addEventListener('visibilitychange', visibility);
  visibility();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) drive.dataset.offscreen = String(!entry.isIntersecting);
    }, {threshold:0});
    observer.observe(drive);
  }
  render();
})();
