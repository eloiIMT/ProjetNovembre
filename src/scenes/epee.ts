import { config } from '../config';
import { arreter, debloquerAudio, jouer, jouerEffort, musique } from '../audio';
import { amorcerVideo } from './video';
import { canvas, ctx, repereEcran, repereScene, vue, chargerImage, Particules, Poussiere, sprites, attendre, voile } from '../fx';
import { Aurore, Traits, tunnelDuTemps, eclat, texturePuits } from '../temps';
import { html, ui, type Scene } from '../scene';

// Images chargées une seule fois, dès le lancement.
const images = Promise.all([chargerImage(config.scene.fondHaut), chargerImage(config.scene.socleBas), chargerImage(config.scene.epee)]);

const C = config.scene;
const SLOT_X = 800;

export function sceneEpee(suivant: () => void): Scene {
  let fondHaut: HTMLImageElement | null = null;
  let socleBas: HTMLImageElement | null = null;
  let epee: HTMLImageElement | null = null;

  const etincelles = new Particules();
  let poussiere: Poussiere;
  let main: HTMLElement;

  // Progression : base = acquis, tirage = geste en cours, retombee = petit recul après lâcher
  let base = 0;
  let tirage = 0;
  let retombee = 0;
  let affiche = 0; // valeur affichée lissée
  let doigt: { id: number; y0: number; effort: boolean } | null = null;
  let inactif = 0; // secondes sans geste (pour l'aide)
  let fini = false;
  let envol = 0; // montée finale de l'épée (unités scène)
  let finale = 0; // 0 → 1 pendant la sortie
  let tourbillon = 0; // 0 → 1 : plongée dans le tunnel du temps
  let tFini = -1; // instant (horloge réelle) où l'épée est sortie
  const aurore = new Aurore();
  const traits = new Traits();
  const tunnel = tunnelDuTemps;
  let actif = true;

  const maxParTirage = 1.34 / C.tirages;
  let nbEfforts = 0;

  function onDown(e: PointerEvent) {
    if (fini || doigt) return;
    debloquerAudio();
    doigt = { id: e.pointerId, y0: e.clientY, effort: false };
    canvas.setPointerCapture(e.pointerId);
    inactif = 0;
    main.classList.remove('visible');
  }

  function onMove(e: PointerEvent) {
    if (!doigt || e.pointerId !== doigt.id || fini) return;
    const d = Math.max(0, (doigt.y0 - e.clientY) / vue.h);
    const avant = tirage;
    tirage = maxParTirage * (1 - Math.exp(-d / 0.22));
    if (!doigt.effort && tirage > 0.03) {
      doigt.effort = true;
      // le tirage qui peut sortir l'épée joue le dernier cri (ralenti)
      jouerEffort(nbEfforts++, base + maxParTirage * 0.9 >= 1);
      jouer('pull');
      navigator.vibrate?.(25);
    }
    // étincelles proportionnelles à la montée
    const gain = tirage - avant;
    if (gain > 0) {
      etincelles.gerbe(SLOT_X, C.ligneSocle - 4, Math.ceil(gain * 900), { vitesse: 380, ouverture: Math.PI * 0.85, taille: 7, vie: 1.1, gravite: 380, dispersion: 70 });
    }
    if (base + tirage >= 1) terminer();
  }

  function onUp(e: PointerEvent) {
    if (!doigt || e.pointerId !== doigt.id) return;
    doigt = null;
    amorcerVideo(); // un geste « up » = occasion de (re)débloquer la vidéo sur iPhone
    if (fini) return;
    const acquis = tirage * 0.8;
    retombee = tirage - acquis;
    base = Math.min(0.999, base + acquis);
    tirage = 0;
    if (retombee > 0.02) navigator.vibrate?.(15);
  }

  async function terminer() {
    if (fini) return;
    fini = true;
    doigt = null;
    base = 1;
    tirage = 0;
    retombee = 0;
    main.classList.remove('visible');
    arreter('musiqueTemple', 0.8);
    jouer('epee');
    musique('sortie', { fondu: 0.05, boucle: false });
    navigator.vibrate?.([60, 40, 120]);
    etincelles.gerbe(SLOT_X, C.ligneSocle, 160, { vitesse: 700, ouverture: Math.PI * 1.1, taille: 10, vie: 1.8, gravite: 300, dispersion: 90 });
    // l'épée s'envole, puis on plonge dans le tunnel de lumière pendant la montée de la musique
    await attendre(6000);
    // le tunnel couvre tout l'écran : la date apparaît directement dedans (pas d'écran blanc)
    if (actif) suivant();
  }

  return {
    demarrer() {
      void images.then(([a, b, c]) => {
        fondHaut = a;
        socleBas = b;
        epee = c;
      });
      poussiere = new Poussiere(110, sprites.blanc, { centreX: SLOT_X, centreY: 380, ecart: 260, tailleMax: 2.6, montee: 7 });
      main = html(`<div class="aide-main" aria-hidden="true"><img alt="" draggable="false"></div>`);
      main.querySelector('img')!.src = C.aideMain;
      ui.append(main);
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      musique('musiqueTemple', { fondu: 2.5 });
      void voile(0, 1400);
    },

    image(dt, t) {
      // ── logique
      if (!fini) {
        inactif += dt;
        if (!doigt && inactif > 3) main.classList.add('visible');
      }
      retombee *= Math.exp(-dt * 7);
      const cible = Math.min(1, base + tirage + retombee);
      affiche += (cible - affiche) * Math.min(1, dt * (doigt ? 18 : 10));
      if (fini) {
        if (tFini < 0) tFini = t;
        // horloge réelle : la séquence dure pareil quel que soit le téléphone
        finale = Math.min(1, (t - tFini) / 1.6);
        tourbillon = Math.min(1, Math.max(0, (t - tFini - 0.7) / 2.2));
        envol += dt * (120 + 1400 * finale * finale);
        affiche = 1;
      }

      // tremblement pendant l'effort
      const force = fini ? 0.6 + finale : doigt ? tirage / maxParTirage : 0;
      const tremble = force * 3.5;
      const sx = (Math.random() - 0.5) * tremble;
      const sy = (Math.random() - 0.5) * tremble;

      // ── dessin
      const I = fini ? 1 : affiche; // intensité de la lumière du temps
      const plonge = tourbillon * tourbillon; // accélère vers la fin
      const cibleY = C.ligneSocle - 160; // point vers lequel on plonge

      repereEcran();
      ctx.fillStyle = '#1a1818';
      ctx.fillRect(0, 0, vue.w, vue.h);
      repereScene(sx, sy);
      // zoom vers la lumière pendant la plongée
      const z = 1 + 1.6 * plonge;
      ctx.translate(SLOT_X, cibleY);
      ctx.scale(z, z);
      ctx.translate(-SLOT_X, -cibleY);

      if (fondHaut) ctx.drawImage(fondHaut, 0, 0, 1600, 900);
      puitsDeLumiere(t, 1 - I);

      let pointeY = C.ligneSocle;
      if (epee) {
        const h = C.epeeHauteur;
        const w = (h * epee.naturalWidth) / epee.naturalHeight;
        const enfoui = h * C.epeeEnfoncee;
        const bas = C.ligneSocle + enfoui * (1 - affiche) - envol;
        pointeY = Math.min(C.ligneSocle, bas);
        const jx = doigt ? (Math.random() - 0.5) * 2 * force : 0;
        ctx.drawImage(epee, SLOT_X - w / 2 + jx, bas - h, w, h);
        // petites étincelles bleues le long de la lame
        if (I > 0.05 && Math.random() < I * 0.8) {
          etincelles.ajouter({ x: SLOT_X + (Math.random() - 0.5) * w * 0.5, y: bas - Math.random() * h * 0.7, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 70, vie: 1.2, taille: 4, sprite: sprites.bleu, gravite: -20 });
        }
      }
      // le socle passe devant la lame (+1px pour éviter un trait entre les deux moitiés)
      if (socleBas) ctx.drawImage(socleBas, 0, C.ligneSocle - 1, 1600, 900 - C.ligneSocle + 1);

      // la salle baigne peu à peu dans la lumière bleue
      if (I > 0.01) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = `rgba(60,120,255,${0.6 * I})`;
        ctx.fillRect(-200, -200, 2000, 1300);
        ctx.globalCompositeOperation = 'source-over';
      }

      aurore.dessiner(t, SLOT_X, C.ligneSocle + 10, I);
      if (I > 0.01) halo(SLOT_X, C.ligneSocle, 110 + 180 * I, 0.12 + 0.22 * I);
      traits.emettre(dt, SLOT_X, C.ligneSocle, I * (fini ? 2.5 : 1), 140 + 520 * I);
      traits.majEtDessiner(dt);

      poussiere.majEtDessiner(dt, t);
      // pendant l'effort, des étincelles dorées montent le long de la lame
      if (doigt && tirage > 0.02 && Math.random() < 0.5) {
        etincelles.ajouter({ x: SLOT_X + (Math.random() - 0.5) * 30, y: C.ligneSocle - Math.random() * 200, vx: (Math.random() - 0.5) * 40, vy: -60 - Math.random() * 60, vie: 0.9, taille: 5, sprite: sprites.or, gravite: 0 });
      }
      etincelles.maj(dt);
      etincelles.dessiner();

      // éclat en étoile : à la sortie de la lame, puis à sa pointe quand elle s'envole
      const scint = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3);
      eclat(SLOT_X, fini ? pointeY : C.ligneSocle - 4, (35 + 70 * I + 60 * finale) * scint, (0.25 + 0.75 * I) * scint);

      // plongée dans le tunnel du temps (repère écran)
      if (tourbillon > 0) {
        repereEcran();
        const cx = vue.ox + SLOT_X * vue.s;
        const cy = vue.oy + cibleY * vue.s;
        tunnel.majEtDessiner(dt, t, Math.min(1, tourbillon * 1.6), 0.3 + 0.7 * tourbillon, cx, cy, 0.45);
      }
    },

    arreter() {
      actif = false;
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      main.remove();
      arreter('musiqueTemple', 0.5);
    },
  };
}

// Rayons de lumière qui tombent du plafond, en léger mouvement.
const PUITS = [
  { x: 560, largeur: 150, phase: 0 },
  { x: 720, largeur: 210, phase: 2.1 },
  { x: 900, largeur: 170, phase: 4.2 },
  { x: 1060, largeur: 130, phase: 1.3 },
];

function puitsDeLumiere(t: number, force: number) {
  if (force <= 0.01) return;
  const tex = texturePuits();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of PUITS) {
    const a = (0.1 + 0.05 * Math.sin(t * 0.35 + p.phase)) * force;
    const dx = Math.sin(t * 0.12 + p.phase) * 25;
    ctx.save();
    ctx.translate(p.x + dx, -20);
    ctx.transform(1, 0, 0.18, 1, 0, 0); // légère inclinaison
    ctx.globalAlpha = a;
    ctx.drawImage(tex, -p.largeur * 0.7, 0, p.largeur * 1.4, 600);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function halo(x: number, y: number, rayon: number, alpha: number) {
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, rayon);
  g.addColorStop(0, `rgba(235,248,255,${Math.min(1, alpha)})`);
  g.addColorStop(0.35, `rgba(110,185,255,${alpha * 0.5})`);
  g.addColorStop(1, 'rgba(60,130,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - rayon, y - rayon, rayon * 2, rayon * 2);
  ctx.globalCompositeOperation = 'source-over';
}
