import { config } from '../config';
import { ctx, repereEcran, vue, attendre, voile, VOILE_NOIR } from '../fx';
import { html, ui, type Scene } from '../scene';

// Un seul élément <video>, créé dès le départ : on le « débloque » pendant un geste
// (toucher du cadeau, lâcher de l'épée) pour pouvoir le lancer avec le son plus tard (iPhone).
const video = document.createElement('video');
video.className = 'video';
video.playsInline = true;
video.setAttribute('playsinline', '');
video.setAttribute('webkit-playsinline', '');
video.preload = 'auto';
video.controls = false;
video.disablePictureInPicture = true;

let absente = false;
let amorcee = false;
let enScene = false; // la scène vidéo utilise l'élément : on n'y touche plus
video.addEventListener('error', () => (absente = true));
video.src = config.video.fichier;

export function amorcerVideo(): void {
  if (amorcee || absente || enScene || !video.paused) return;
  const p = video.play();
  p.then(() => {
    if (enScene) return;
    video.pause();
    video.currentTime = config.video.debut;
    amorcee = true;
  }).catch(() => {
    /* on réessaiera au prochain geste */
  });
}

// Lumière d'ambiance façon extension « Ambient light » de YouTube :
// la vidéo est redessinée derrière elle, ses bords étirés jusqu'aux bords de l'écran,
// puis floutée (blur 4,5 % de la hauteur de la vidéo, sans assombrissement : fade 0 %).
const ambiance = document.createElement('canvas');
ambiance.className = 'ambiance';
const amb = ambiance.getContext('2d')!;
const RESOLUTION = 0.35; // dessinée en basse définition (de toute façon floutée)
const FLOU = 0.045; // 4,5 %
const BORD = 0.03; // épaisseur (en part de l'image) des bords étirés vers l'extérieur
let tailleAmbiance = '';

function majAmbiance(): void {
  if (video.readyState < 2 || !video.videoWidth) return;
  const r = video.getBoundingClientRect();
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  // partie visible de la vidéo (source) et rectangle où elle s'affiche (écran)
  let sx = 0, sy = 0, sw = vw, sh = vh, X: number, Y: number, W: number, H: number;
  if (getComputedStyle(video).objectFit === 'cover') {
    const k = Math.max(r.width / vw, r.height / vh);
    sw = r.width / k;
    sh = r.height / k;
    sx = (vw - sw) / 2;
    sy = (vh - sh) / 2;
    [X, Y, W, H] = [r.left, r.top, r.width, r.height];
  } else {
    const k = Math.min(r.width / vw, r.height / vh);
    W = vw * k;
    H = vh * k;
    X = r.left + (r.width - W) / 2;
    Y = r.top + (r.height - H) / 2;
  }

  // le canvas déborde de l'écran pour que le flou n'assombrisse pas les bords
  const flou = Math.round(FLOU * H);
  const m = flou * 3;
  const taille = `${vue.w}x${vue.h}x${flou}`;
  if (taille !== tailleAmbiance) {
    tailleAmbiance = taille;
    Object.assign(ambiance.style, { left: `${-m}px`, top: `${-m}px`, width: `${vue.w + 2 * m}px`, height: `${vue.h + 2 * m}px`, filter: `blur(${flou}px)` });
    ambiance.width = Math.round((vue.w + 2 * m) * RESOLUTION);
    ambiance.height = Math.round((vue.h + 2 * m) * RESOLUTION);
  }
  amb.setTransform(RESOLUTION, 0, 0, RESOLUTION, m * RESOLUTION, m * RESOLUTION);

  const [x0, y0, x1, y1] = [-m, -m, vue.w + m, vue.h + m];
  const ex = sw * BORD;
  const ey = sh * BORD;
  const dessin = (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => {
    if (g > 0.5 && h > 0.5) amb.drawImage(video, a, b, c, d, e, f, g, h);
  };
  dessin(sx, sy, sw, sh, X, Y, W, H); // la vidéo
  dessin(sx, sy, sw, ey, X, y0, W, Y - y0); // haut étiré
  dessin(sx, sy + sh - ey, sw, ey, X, Y + H, W, y1 - Y - H); // bas étiré
  dessin(sx, sy, ex, sh, x0, Y, X - x0, H); // gauche
  dessin(sx + sw - ex, sy, ex, sh, X + W, Y, x1 - X - W, H); // droite
  dessin(sx, sy, ex, ey, x0, y0, X - x0, Y - y0); // coins
  dessin(sx + sw - ex, sy, ex, ey, X + W, y0, x1 - X - W, Y - y0);
  dessin(sx, sy + sh - ey, ex, ey, x0, Y + H, X - x0, y1 - Y - H);
  dessin(sx + sw - ex, sy + sh - ey, ex, ey, X + W, Y + H, x1 - X - W, y1 - Y - H);
}

export function sceneVideo(suivant: () => void): Scene {
  let bouton: HTMLElement | null = null;
  let message: HTMLElement | null = null;
  let actif = true;
  let fin = false;
  let securite = 0;

  async function terminer() {
    if (fin || !actif) return;
    fin = true;
    clearTimeout(securite);
    await voile(1, 1200, VOILE_NOIR);
    video.pause();
    if (actif) suivant();
  }

  function surTemps() {
    const f = config.video.fin;
    if (f != null && video.currentTime >= f) void terminer();
  }

  async function lancer() {
    try {
      video.muted = false;
      await video.play();
      amorcee = true;
      bouton?.remove();
      bouton = null;
      // filet de sécurité si « ended » n'arrive jamais
      const duree = (config.video.fin ?? (isFinite(video.duration) ? video.duration : 60)) - config.video.debut;
      securite = window.setTimeout(terminer, (duree + 4) * 1000);
    } catch (e) {
      // fichier absent ou illisible : on passe à la suite
      if (absente || (e instanceof DOMException && e.name === 'NotSupportedError')) {
        sansVideoSiActif();
        return;
      }
      // lecture avec le son refusée : on demande un toucher
      if (!bouton && actif && !message) {
        bouton = html(`<button class="bouton-lecture" aria-label="Lancer la vidéo"><span>▶</span></button>`);
        bouton.addEventListener('click', () => void lancer());
        ui.append(bouton);
      }
    }
  }

  async function sansVideo() {
    bouton?.remove();
    bouton = null;
    message = html(`<div class="message-manquant">(la vidéo du concert ira ici)</div>`);
    ui.append(message);
    await voile(0, 600);
    await attendre(2500);
    void terminer();
  }

  return {
    demarrer() {
      enScene = true;
      video.addEventListener('ended', terminer);
      video.addEventListener('timeupdate', surTemps);
      video.addEventListener('error', sansVideoSiActif);
      ui.append(ambiance, video);
      if (absente) {
        void sansVideo();
        return;
      }
      try {
        video.currentTime = config.video.debut;
      } catch {
        /* métadonnées pas encore chargées */
      }
      void voile(0, 800);
      void lancer();
    },

    image() {
      repereEcran();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, vue.w, vue.h);
      majAmbiance();
    },

    arreter() {
      actif = false;
      enScene = false;
      clearTimeout(securite);
      video.pause();
      video.removeEventListener('ended', terminer);
      video.removeEventListener('timeupdate', surTemps);
      video.removeEventListener('error', sansVideoSiActif);
      video.remove();
      ambiance.remove();
      bouton?.remove();
      message?.remove();
    },
  };

  function sansVideoSiActif() {
    if (actif && !message) void sansVideo();
  }
}
