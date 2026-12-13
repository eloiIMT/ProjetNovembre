import { config } from '../config';
import { debloquerAudio, jouer } from '../audio';
import { amorcerVideo } from './video';
import { ctx, repereEcran, repereScene, versScene, vue, Particules, Poussiere, sprites, attendre, voile } from '../fx';
import { html, ui, type Scene } from '../scene';

// largeur du faisceau de lumière, en part de la largeur de la boîte
const BOITE_LARGEUR = 0.6;

export function sceneCadeau(suivant: () => void): Scene {
  let el: HTMLElement;
  let poussiere: Poussiere;
  const etincelles = new Particules();
  let ouvert = false;
  let lueur = 0; // lumière dorée qui sort de la boîte (0 → 1)
  let source = { x: 0, y: 0 }; // point de sortie de la lumière (scène)
  let L = 260; // largeur de la boîte (scène) : la lumière et les étincelles s'y ajustent
  let emission = 0;
  let actif = true;

  async function ouvrir() {
    if (ouvert) return;
    ouvert = true;
    debloquerAudio();
    amorcerVideo();
    jouer('cadeau');
    el.classList.add('ouvert');
    navigator.vibrate?.(40);

    const r = el.getBoundingClientRect();
    source = versScene(r.left + r.width / 2, r.top + r.height * config.cadeau.sortieLumiere);
    L = (r.width * BOITE_LARGEUR) / vue.s;

    await attendre(380); // la boîte tremble…
    if (!actif) return;
    emission = 1.1; // …puis la lumière jaillit
    etincelles.gerbe(source.x, source.y, 90, { vitesse: 2 * L, ouverture: Math.PI * 0.9, taille: 9, vie: 1.6, gravite: 180, dispersion: 0.3 * L });
    await attendre(1500);
    if (!actif) return;
    await voile(1, 700, 'radial-gradient(circle at 50% 50%, #fffdf3 0%, #ffe9a8 60%, #f4c75a 100%)');
    if (actif) suivant();
  }

  return {
    demarrer() {
      el = html(`
        <div class="cadeau" role="button" aria-label="Ouvrir le cadeau">
          <img class="boite" alt="" draggable="false">
          <div class="lueur"></div>
          <img class="couvercle" alt="" draggable="false">
          <img class="etiquette" alt="Pour Jade" draggable="false">
        </div>`);
      el.querySelector<HTMLImageElement>('.boite')!.src = config.cadeau.boite;
      el.querySelector<HTMLImageElement>('.couvercle')!.src = config.cadeau.couvercle;
      el.querySelector<HTMLImageElement>('.etiquette')!.src = config.cadeau.etiquette;
      el.addEventListener('click', ouvrir);
      ui.append(el);
      poussiere = new Poussiere(45, sprites.or, { tailleMax: 2.2, montee: 6 });
      void voile(0, 900);
    },

    image(dt, t) {
      repereEcran();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, vue.w, vue.h);
      repereScene();

      if (emission > 0) {
        emission -= dt;
        etincelles.gerbe(source.x, source.y, Math.ceil(dt * 120), { vitesse: 1.6 * L, ouverture: Math.PI * 0.6, taille: 8, vie: 1.3, gravite: 120, dispersion: 0.23 * L });
      }
      lueur += ((ouvert && emission > -0.6 ? 1 : 0) - lueur) * Math.min(1, dt * 4);

      poussiere.majEtDessiner(dt, t, ouvert ? 0.4 : 1);

      if (lueur > 0.01) {
        // colonne de lumière dorée qui sort de la boîte
        ctx.globalCompositeOperation = 'lighter';
        const h = Math.max(900, 3.5 * L);
        const g = ctx.createLinearGradient(0, source.y, 0, source.y - h);
        g.addColorStop(0, `rgba(255,220,130,${0.55 * lueur})`);
        g.addColorStop(1, 'rgba(255,220,130,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(source.x - 0.23 * L, source.y);
        ctx.lineTo(source.x + 0.23 * L, source.y);
        ctx.lineTo(source.x + L, source.y - h);
        ctx.lineTo(source.x - L, source.y - h);
        ctx.fill();
        const R = 1.2 * L;
        const halo = ctx.createRadialGradient(source.x, source.y, 0, source.x, source.y, R);
        halo.addColorStop(0, `rgba(255,240,190,${0.8 * lueur})`);
        halo.addColorStop(1, 'rgba(255,200,90,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(source.x - R, source.y - R, 2 * R, 2 * R);
        ctx.globalCompositeOperation = 'source-over';
      }

      etincelles.maj(dt);
      etincelles.dessiner();
    },

    arreter() {
      actif = false;
      el.remove();
    },
  };
}
