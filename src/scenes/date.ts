import { config } from '../config';
import { jouer } from '../audio';
import { ctx, repereEcran, repereScene, vue, Poussiere, sprites, attendre, voile, VOILE_BLANC, VOILE_NOIR } from '../fx';
import { html, ui, type Scene } from '../scene';
import { tunnelDuTemps } from '../temps';

const deux = (n: number) => String(n).padStart(2, '0');
const jour = (d: Date) => `${deux(d.getDate())}/${deux(d.getMonth() + 1)}/${d.getFullYear()}`;
const heure = (d: Date) => `${deux(d.getHours())}:${deux(d.getMinutes())}`;
/** Numéro du jour calendaire (insensible aux changements d'heure été/hiver). */
const numJour = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;

/** Une ligne où chaque caractère a sa propre case de largeur fixe : rien ne bouge en défilant. */
function ligne(classe: string, modele: string) {
  const el = html(`<div class="${classe}"></div>`);
  const cases = [...modele].map((ch) => {
    const span = document.createElement('span');
    span.className = /\d/.test(ch) ? 'chiffre' : 'sep';
    span.textContent = ch;
    el.append(span);
    return span;
  });
  return {
    el,
    ecrire(texte: string) {
      for (let i = 0; i < cases.length; i++) if (cases[i].textContent !== texte[i]) cases[i].textContent = texte[i];
    },
  };
}

const lisse = (x: number) => x * x * (3 - 2 * x);

// démarre très doucement, file au milieu, puis ralentit longuement avant d'arriver (ease-in-out quintique)
function ease(x: number): number {
  return x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2;
}

export function sceneDate(suivant: () => void): Scene {
  let el: HTMLElement;
  let elJour: ReturnType<typeof ligne>;
  let elHeure: ReturnType<typeof ligne>;
  let poussiere: Poussiere;
  let poussiere2: Poussiere;
  const c = config.concert;
  const cible = new Date(c.annee, c.mois - 1, c.jour, c.heure, c.minute);
  let depart: Date;
  let t0 = -1; // horloge réelle (indépendante du nombre d'images par seconde)
  let arrive = false;
  let dernierJour = 0;
  let dernierTic = -1;
  let tics = 0; // nombre de tics joués (lisible dans data-tics)
  let actif = true;
  const tunnel = tunnelDuTemps;
  let vitesse = 0; // vitesse du défilement (0 → 1), pilote la vitesse du tunnel
  // enchaînement depuis la sortie de l'épée : on part de l'état du tunnel (rapide, lumineux,
  // centré sur le socle) et on glisse en ~2 s vers l'ambiance plus calme de la date
  const ENTREE = 2;
  let depuisCx = -1;
  let depuisCy = -1;

  async function arrivee() {
    arrive = true;
    elJour.ecrire(jour(cible));
    elHeure.ecrire(heure(cible));
    el.classList.add('arrive');
    jouer('tic'); // dernier clic : on y est
    navigator.vibrate?.(80);
    await voile(0.85, 120, VOILE_BLANC);
    await voile(0, 600);
    if (!actif) return;
    await attendre(500);
    el.classList.add('avec-lieu');
    await attendre(2600);
    if (!actif) return;
    await voile(1, 900, VOILE_NOIR);
    if (actif) suivant();
  }

  return {
    demarrer() {
      depart = new Date();
      depart.setSeconds(0, 0);
      dernierJour = numJour(depart);
      el = html(`<div class="date"></div>`);
      elJour = ligne('date-jour', jour(depart));
      elHeure = ligne('date-heure', heure(depart));
      const lieu = html(`<div class="date-lieu"></div>`);
      lieu.textContent = c.lieu;
      el.append(elJour.el, elHeure.el, lieu);
      ui.append(el);
      requestAnimationFrame(() => el.classList.add('visible')); // les chiffres apparaissent en fondu
      depuisCx = tunnel.cx >= 0 ? tunnel.cx : vue.w / 2;
      depuisCy = tunnel.cy >= 0 ? tunnel.cy : vue.h / 2;
      poussiere = new Poussiere(90, sprites.bleu, { tailleMax: 4, montee: 14 });
      poussiere2 = new Poussiere(50, sprites.blanc, { tailleMax: 2, montee: 9 });
      void voile(0, 1800);
    },

    image(dt, t) {
      if (!arrive) {
        if (t0 < 0) t0 = t;
        const temps = t - t0 - 2.6; // pause sur la date du jour, le temps que la musique de l'épée se termine
        const x = Math.min(1, Math.max(0, temps / config.dureeDefilement));
        const d = new Date(depart.getTime() + (cible.getTime() - depart.getTime()) * ease(x));
        vitesse = Math.min(1, (ease(Math.min(1, x + 0.01)) - ease(x)) / 0.05);
        const j = jour(d);
        const h = heure(d);
        elJour.ecrire(j);
        elHeure.ecrire(h);
        // un tic quand le jour change, mais au plus un toutes les 0,07 s (sinon ça grésille quand ça file)
        const n = numJour(d);
        if (n !== dernierJour) {
          dernierJour = n;
          if (t - dernierTic > 0.07) {
            dernierTic = t;
            jouer('tic');
            el.dataset.tics = String(++tics);
          }
        }
        if (x >= 1) void arrivee();
      }

      if (arrive) vitesse *= Math.exp(-dt * 3);
      const e = lisse(Math.min(1, (t - t0) / ENTREE)); // 0 → 1 pendant l'enchaînement
      const mix = (a: number, b: number) => a + (b - a) * e;
      repereEcran();
      tunnel.majEtDessiner(dt, t, 1, mix(1, 0.15 + 0.85 * vitesse), mix(depuisCx, vue.w / 2), mix(depuisCy, vue.h / 2), mix(0.45, 0.15), mix(0, 0.4));
      // léger voile au centre pour que les chiffres restent lisibles
      const g = ctx.createRadialGradient(vue.w / 2, vue.h / 2, 0, vue.w / 2, vue.h / 2, Math.min(vue.w, vue.h) * 0.6);
      g.addColorStop(0, `rgba(3,10,40,${0.35 * e})`);
      g.addColorStop(1, 'rgba(3,10,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, vue.w, vue.h);
      repereScene();
      poussiere.majEtDessiner(dt, t, e);
      poussiere2.majEtDessiner(dt, t, e);
    },

    arreter() {
      actif = false;
      el.remove();
    },
  };
}
