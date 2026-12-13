import { config, type NomSon } from './config';

// Tous les sons passent par un seul AudioContext (débloqué au toucher du cadeau),
// ce qui permet ensuite de jouer n'importe quel son sans nouveau geste, même sur iPhone.

type Cle = NomSon | `effort${number}`;

let ctx: AudioContext | null = null;
const buffers = new Map<Cle, AudioBuffer>();

/** Chemin de chaque son (les efforts sont une liste : effort0, effort1…). */
function chemins(): [Cle, string][] {
  const liste: [Cle, string][] = [];
  for (const [nom, val] of Object.entries(config.sons)) {
    if (Array.isArray(val)) val.forEach((c, i) => liste.push([`effort${i}`, c]));
    else liste.push([nom as NomSon, val]);
  }
  return liste;
}

// Les fichiers sont téléchargés dès l'ouverture de la page (pas besoin de geste pour ça) ;
// ils sont décodés dès que l'AudioContext existe, pour être prêts au premier toucher.
const octets = new Map<Cle, Promise<ArrayBuffer | null>>(
  chemins().map(([cle, chemin]) => [
    cle,
    fetch(chemin)
      .then((rep) =>
        // Le serveur de dev renvoie index.html (200) pour un fichier absent : on l'écarte.
        rep.ok && !(rep.headers.get('content-type') ?? '').includes('text/html') ? rep.arrayBuffer() : null,
      )
      .catch(() => null),
  ]),
);

export function debloquerAudio(): void {
  if (!ctx) {
    ctx = new AudioContext();
    for (const cle of octets.keys()) void decoder(cle);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

async function decoder(cle: Cle): Promise<void> {
  try {
    const donnees = await octets.get(cle);
    if (!donnees) return; // son absent : on continue sans
    buffers.set(cle, await ctx!.decodeAudioData(donnees));
    // un son court demandé il y a moins d'1,5 s part maintenant
    const court = coursEnAttente.get(cle);
    coursEnAttente.delete(cle);
    if (court && performance.now() - court.quand < 1500) jouer(cle, court.vol);
    const attente = enAttente.get(cle as NomSon);
    if (attente) {
      enAttente.delete(cle as NomSon);
      musique(cle as NomSon, attente);
    }
  } catch {
    /* son illisible : on continue sans */
  }
}

const coursEnAttente = new Map<Cle, { vol: number; quand: number }>();

// les cris (effort0, effort1…) partagent le réglage « efforts »
const volume = (nom: string) => config.volumes[nom.startsWith('effort') ? 'efforts' : nom] ?? 1;

// ── Sons courts ──────────────────────────────────────────────

export function jouer(cle: Cle, vol = 1): void {
  const buf = buffers.get(cle);
  if (!ctx) return;
  if (!buf) {
    coursEnAttente.set(cle, { vol, quand: performance.now() }); // pas encore décodé : il partira dès que prêt
    return;
  }
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = volume(cle) * vol;
  src.buffer = buf;
  src.connect(gain).connect(ctx.destination);
  const extrait = config.extraits[cle];
  if (extrait) src.start(0, extrait[0], extrait[1]);
  else src.start();
}

/** Son d'effort n° i (le dernier de la liste sert pour le tirage final). */
export function jouerEffort(i: number, final: boolean): void {
  const n = config.sons.efforts.length;
  if (!n) return;
  jouer(`effort${final ? n - 1 : Math.max(0, Math.min(i, n - 2))}`);
}

// ── Musiques (fondu d'entrée et de sortie) ──

interface Piste {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

interface Options {
  fondu?: number;
  boucle?: boolean;
}

const pistes = new Map<NomSon, Piste>();
const enAttente = new Map<NomSon, Options>();

/** Lance une musique (en fondu). Si elle n'est pas encore chargée, elle démarrera dès qu'elle le sera. */
export function musique(nom: NomSon, opts: Options = {}): void {
  const { fondu = 1.5, boucle = true } = opts;
  if (pistes.has(nom)) return;
  const buf = buffers.get(nom);
  if (!ctx || !buf) {
    enAttente.set(nom, opts);
    return;
  }
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  src.loop = boucle;
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(volume(nom), ctx.currentTime + fondu);
  src.connect(gain).connect(ctx.destination);
  src.start();
  src.onended = () => pistes.get(nom) === piste && pistes.delete(nom);
  const piste: Piste = { src, gain };
  pistes.set(nom, piste);
}

/** Arrête une musique en fondu. */
export function arreter(nom: NomSon, fondu = 1): void {
  enAttente.delete(nom);
  const p = pistes.get(nom);
  if (!ctx || !p) return;
  pistes.delete(nom);
  const t = ctx.currentTime;
  p.gain.gain.cancelScheduledValues(t);
  p.gain.gain.setValueAtTime(p.gain.gain.value, t);
  p.gain.gain.linearRampToValueAtTime(0, t + fondu);
  p.src.stop(t + fondu + 0.05);
}

export function arreterTout(): void {
  for (const nom of [...pistes.keys()]) arreter(nom, 0.3);
  enAttente.clear();
}
