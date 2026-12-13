import { config } from '../config';
import { debloquerAudio, jouer } from '../audio';
import { amorcerVideo } from './video';
import { ctx, repereEcran, repereScene, versScene, vue, Particules, Poussiere, sprites, attendre, voile } from '../fx';
import { html, ui, type Scene } from '../scene';

const DEFAUT = { boite: 'assets/cadeau/boite.svg', couvercle: 'assets/cadeau/couvercle.svg' };

export function sceneCadeau(suivant: () => void): Scene {
  let el: HTMLElement;
  let poussiere: Poussiere;
  const etincelles = new Particules();
  let ouvert = false;
  let lueur = 0; // lumière dorée qui sort de la boîte (0 → 1)
  let source = { x: 0, y: 0 }; // point de sortie de la lumière (scène)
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

    await attendre(380); // la boîte tremble…
    if (!actif) return;
    emission = 1.1; // …puis la lumière jaillit
    etincelles.gerbe(source.x, source.y, 90, { vitesse: 520, ouverture: Math.PI * 0.9, taille: 9, vie: 1.6, gravite: 180, dispersion: 80 });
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
          <img class="couvercle" alt="" draggable="false">
        </div>`);
      const boite = el.querySelector<HTMLImageElement>('.boite')!;
      const couvercle = el.querySelector<HTMLImageElement>('.couvercle')!;
      // si votre image est introuvable, on remet le cadeau provisoire
      boite.onerror = () => boite.src !== new URL(DEFAUT.boite, location.href).href && (boite.src = DEFAUT.boite);
      couvercle.onerror = () => couvercle.src !== new URL(DEFAUT.couvercle, location.href).href && (couvercle.src = DEFAUT.couvercle);
      boite.src = config.cadeau.boite;
      couvercle.src = config.cadeau.couvercle;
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
        etincelles.gerbe(source.x, source.y, Math.ceil(dt * 120), { vitesse: 420, ouverture: Math.PI * 0.6, taille: 8, vie: 1.3, gravite: 120, dispersion: 60 });
      }
      lueur += ((ouvert && emission > -0.6 ? 1 : 0) - lueur) * Math.min(1, dt * 4);

      poussiere.majEtDessiner(dt, t, ouvert ? 0.4 : 1);

      if (lueur > 0.01) {
        // colonne de lumière dorée qui sort de la boîte
        ctx.globalCompositeOperation = 'lighter';
        const h = 900;
        const g = ctx.createLinearGradient(0, source.y, 0, source.y - h);
        g.addColorStop(0, `rgba(255,220,130,${0.55 * lueur})`);
        g.addColorStop(1, 'rgba(255,220,130,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(source.x - 60, source.y);
        ctx.lineTo(source.x + 60, source.y);
        ctx.lineTo(source.x + 260, source.y - h);
        ctx.lineTo(source.x - 260, source.y - h);
        ctx.fill();
        const halo = ctx.createRadialGradient(source.x, source.y, 0, source.x, source.y, 320);
        halo.addColorStop(0, `rgba(255,240,190,${0.8 * lueur})`);
        halo.addColorStop(1, 'rgba(255,200,90,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(source.x - 320, source.y - 320, 640, 640);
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
