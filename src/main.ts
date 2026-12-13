import './style.css';
import { config } from './config';
import { arreterTout, debloquerAudio } from './audio';
import { redimensionner, voile, VOILE_NOIR } from './fx';
import type { Etape, Scene } from './scene';
import { sceneCadeau } from './scenes/cadeau';
import { sceneEpee } from './scenes/epee';
import { sceneDate } from './scenes/date';
import { sceneVideo, amorcerVideo } from './scenes/video';
import { sceneFin } from './scenes/fin';

// Police Hylia (facultative) : chargée si le fichier existe, sinon Cinzel.
new FontFace('Hylia', `url(${config.police})`)
  .load()
  .then((f) => document.fonts.add(f))
  .catch(() => {});

const ordre: Etape[] = ['cadeau', 'epee', 'date', 'video', 'fin'];
const fabriques: Record<Etape, (suivant: () => void) => Scene> = {
  cadeau: sceneCadeau,
  epee: sceneEpee,
  date: sceneDate,
  video: sceneVideo,
  fin: sceneFin,
};

let courante: Scene | null = null;

function aller(etape: Etape): void {
  courante?.arreter();
  const i = ordre.indexOf(etape);
  const suivant = etape === 'fin' ? rejouer : () => aller(ordre[i + 1]);
  courante = fabriques[etape](suivant);
  courante.demarrer();
}

async function rejouer(): Promise<void> {
  arreterTout();
  await voile(1, 700, VOILE_NOIR);
  history.replaceState(null, '', location.pathname);
  aller('cadeau');
}

// ── Boucle d'animation
let avant = performance.now();
function boucleImage(maintenant: number): void {
  const dt = Math.min(0.05, (maintenant - avant) / 1000);
  avant = maintenant;
  courante?.image?.(dt, maintenant / 1000);
  requestAnimationFrame(boucleImage);
}

// ── Gestes globaux : sur iPhone, seul un « toucher relâché » débloque son et vidéo.
const debloquer = () => {
  debloquerAudio();
  amorcerVideo();
};
window.addEventListener('pointerup', debloquer);
window.addEventListener('click', debloquer);
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('resize', redimensionner);

// ── Démarrage (?etape=epee|date|video|fin pour tester une étape directement)
redimensionner();
const demandee = new URLSearchParams(location.search).get('etape') as Etape | null;
aller(demandee && ordre.includes(demandee) ? demandee : 'cadeau');
requestAnimationFrame(boucleImage);
