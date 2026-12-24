// Capture de l'invitation d'installation (Android / Chrome / Edge).
// L'événement arrive tôt, souvent avant l'affichage du guide : on le garde ici.
let invitation = null;
const abonnes = new Set();
const prevenir = () => abonnes.forEach((fn) => fn(invitation));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    invitation = e;
    prevenir();
  });
  window.addEventListener('appinstalled', () => {
    invitation = null;
    prevenir();
  });
}

export const invitationInstallation = () => invitation;

export const suivreInvitation = (fn) => {
  abonnes.add(fn);
  return () => abonnes.delete(fn);
};

/** Ouvre la fenêtre d'installation native. Renvoie true si l'utilisateur a accepté. */
export async function lancerInstallation() {
  if (!invitation) return false;
  const e = invitation;
  invitation = null;
  prevenir();
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

/** L'application est-elle déjà ouverte en mode installé ? */
export const estAppInstallee = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

/** Système du téléphone, pour mettre en avant les bonnes instructions. */
export function detecterSysteme() {
  if (typeof navigator === 'undefined') return 'autre';
  const ua = navigator.userAgent || '';
  // iPad récents : se présentent comme un Mac avec écran tactile
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'autre';
}
