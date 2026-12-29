// Va caricato per primo: Android manda l'evento di installazione molto presto.
window.installEvent = null;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  window.installEvent = e;
  dispatchEvent(new Event('install-ready'));
});
