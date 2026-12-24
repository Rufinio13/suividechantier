// Adresse publique de l'application : utilisée pour les liens d'activation et le QR code d'installation.
// On n'utilise jamais window.location.origin : depuis un PC de développement, il vaudrait http://localhost.
const DEFAUT = 'https://suividechantier.vercel.app';

const brute = (import.meta.env.VITE_PUBLIC_SITE_URL || DEFAUT).trim().replace(/\/+$/, '');

// Une adresse non https est refusée : on retombe sur l'adresse de production
export const SITE_URL_PUBLIQUE = /^https:\/\//i.test(brute) ? brute : DEFAUT;

export const URL_INSTALLATION = `${SITE_URL_PUBLIQUE}/installer`;

export const estLienHttps = (lien) => typeof lien === 'string' && /^https:\/\//i.test(lien);
