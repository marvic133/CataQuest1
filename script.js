(() => {
  const island = document.getElementById('island');
  const clouds = document.getElementById('clouds');
  const ui     = document.getElementById('ui');
  const start  = document.getElementById('start');

  let revealed = false;

  function reveal() {
    if (revealed) return;
    revealed = true;
    ui.classList.add('show');
    ui.setAttribute('aria-hidden', 'false');
    start.tabIndex = 0;
  }

  // Island video plays once and holds on its last frame (the peak), then the text slams in.
  island.loop = false;
  island.addEventListener('ended', reveal);
  island.addEventListener('error', reveal);
  // Safety net if autoplay is blocked or the video never loads
  setTimeout(() => { if (island.paused && island.currentTime === 0) reveal(); }, 6000);

  // Clouds loop forever from the start
  clouds.loop = true;

  function kick() {
    island.play().catch(() => {});
    clouds.play().catch(() => {});
  }
  kick();
  ['pointerdown', 'keydown', 'touchstart'].forEach(e =>
    window.addEventListener(e, () => {
      if (island.paused && !island.ended) kick();
    }, { once: true })
  );
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      if (clouds.paused) clouds.play().catch(() => {});
      if (island.paused && !island.ended) island.play().catch(() => {});
    }
  });

  // Start button
  start.addEventListener('click', () => {
    // TODO: hook up your game here, e.g. window.location.href = 'game.html';
    document.dispatchEvent(new CustomEvent('cataquest:start'));
    console.log('CataQuest: Start pressed');
  });
})();