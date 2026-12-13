import { config } from '../config';
import { jouer } from '../audio';
import { ctx, repereEcran, repereScene, vue, Poussiere, sprites, voile } from '../fx';
import { html, ui, type Scene } from '../scene';

export function sceneFin(rejouer: () => void): Scene {
  let el: HTMLElement;
  let poussiere: Poussiere;

  return {
    demarrer() {
      el = html(`
        <div class="fin">
          <div class="fin-cadre">
            <img class="fin-image" alt="Joyeux anniversaire Jade" draggable="false">
            <div class="fin-provisoire">image de fin</div>
          </div>
          <button class="rejouer">Rejouer</button>
        </div>`);
      const img = el.querySelector<HTMLImageElement>('.fin-image')!;
      img.onload = () => el.classList.add('avec-image');
      img.src = config.imageFin;
      el.querySelector('.rejouer')!.addEventListener('click', rejouer);
      ui.append(el);
      poussiere = new Poussiere(60, sprites.or, { tailleMax: 2.5, montee: 6 });
      jouer('imageFin');
      void voile(0, 1500);
    },

    image(dt, t) {
      repereEcran();
      ctx.fillStyle = '#05070c';
      ctx.fillRect(0, 0, vue.w, vue.h);
      repereScene();
      poussiere.majEtDessiner(dt, t, 0.7);
    },

    arreter() {
      el.remove();
    },
  };
}
