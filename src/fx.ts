// Canvas plein écran + repère « scène » 1600×900 cadré en mode cover sur le socle.
// Tout ce qui est dessiné dans la scène (fonds, épée, particules) utilise ce repère.

export const SCENE_W = 1600;
export const SCENE_H = 900;
const ANCRE_X = 800; // centre du socle
const ANCRE_Y = 480;

export const canvas = document.getElementById('scene') as HTMLCanvasElement;
export const ctx = canvas.getContext('2d')!;

export const vue = { w: 0, h: 0, dpr: 1, s: 1, ox: 0, oy: 0 };

export function redimensionner(): void {
  vue.dpr = Math.min(window.devicePixelRatio || 1, 2);
  vue.w = window.innerWidth;
  vue.h = window.innerHeight;
  canvas.width = Math.round(vue.w * vue.dpr);
  canvas.height = Math.round(vue.h * vue.dpr);
  vue.s = Math.max(vue.w / SCENE_W, vue.h / SCENE_H);
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  vue.ox = clamp(vue.w / 2 - ANCRE_X * vue.s, vue.w - SCENE_W * vue.s, 0);
  vue.oy = clamp(vue.h / 2 - ANCRE_Y * vue.s, vue.h - SCENE_H * vue.s, 0);
}

/** Place le contexte dans le repère scène (avec un éventuel tremblement en px écran). */
export function repereScene(dx = 0, dy = 0): void {
  const k = vue.dpr * vue.s;
  ctx.setTransform(k, 0, 0, k, vue.dpr * (vue.ox + dx), vue.dpr * (vue.oy + dy));
}

/** Repère écran en px CSS. */
export function repereEcran(): void {
  ctx.setTransform(vue.dpr, 0, 0, vue.dpr, 0, 0);
}

/** Point écran (px CSS) → point scène. */
export function versScene(x: number, y: number): { x: number; y: number } {
  return { x: (x - vue.ox) / vue.s, y: (y - vue.oy) / vue.s };
}

/** Rectangle visible de la scène (utile pour placer des particules à l'écran). */
export function zoneVisible() {
  const a = versScene(0, 0);
  const b = versScene(vue.w, vue.h);
  return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
}

export function chargerImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img.naturalWidth > 0 ? img : null);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

// ── Sprites lumineux ─────────────────────────────────────────

function sprite(r: number, g: number, b: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, `rgba(${r},${g},${b},0.9)`);
  grd.addColorStop(0.5, `rgba(${r},${g},${b},0.25)`);
  grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grd;
  x.fillRect(0, 0, 64, 64);
  return c;
}

export const sprites = {
  or: sprite(255, 196, 70),
  blanc: sprite(230, 240, 255),
  bleu: sprite(90, 170, 255),
};

// ── Particules ───────────────────────────────────────────────

export interface Particule {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vie: number; // secondes restantes
  max: number;
  taille: number;
  sprite: HTMLCanvasElement;
  gravite: number;
  frottement: number;
}

export class Particules {
  liste: Particule[] = [];

  ajouter(p: Partial<Particule> & { x: number; y: number }): void {
    const vie = p.vie ?? 1;
    this.liste.push({
      vx: 0,
      vy: 0,
      taille: 6,
      sprite: sprites.or,
      gravite: 0,
      frottement: 0.98,
      ...p,
      vie,
      max: vie,
    });
  }

  /** Gerbe d'étincelles autour d'un point. */
  gerbe(x: number, y: number, n: number, opts: { vitesse?: number; angle?: number; ouverture?: number; sprite?: HTMLCanvasElement; taille?: number; vie?: number; gravite?: number; dispersion?: number } = {}): void {
    const { vitesse = 300, angle = -Math.PI / 2, ouverture = Math.PI, sprite = sprites.or, taille = 7, vie = 1.2, gravite = 260, dispersion = 0 } = opts;
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * ouverture;
      const v = vitesse * (0.3 + Math.random() * 0.9);
      this.ajouter({
        x: x + (Math.random() - 0.5) * dispersion,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vie: vie * (0.5 + Math.random() * 0.8),
        taille: taille * (0.5 + Math.random()),
        sprite,
        gravite,
        frottement: 0.97,
      });
    }
  }

  maj(dt: number): void {
    const l = this.liste;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.vie -= dt;
      if (p.vie <= 0) {
        l[i] = l[l.length - 1];
        l.pop();
        continue;
      }
      const f = Math.pow(p.frottement, dt * 60);
      p.vx *= f;
      p.vy = p.vy * f + p.gravite * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  dessiner(): void {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.liste) {
      const k = p.vie / p.max;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      const t = p.taille * (0.4 + 0.6 * k);
      ctx.drawImage(p.sprite, p.x - t, p.y - t, t * 2, t * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  vider(): void {
    this.liste.length = 0;
  }
}

// ── Poussière lumineuse qui flotte ───────────────────────────

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  taille: number;
  phase: number;
  freq: number;
  alpha: number;
}

export class Poussiere {
  grains: Grain[] = [];

  constructor(
    n: number,
    private sprite: HTMLCanvasElement,
    private opts: { centreX?: number; centreY?: number; ecart?: number; tailleMax?: number; montee?: number } = {},
  ) {
    for (let i = 0; i < n; i++) this.grains.push(this.nouveau(true));
  }

  private nouveau(partout: boolean): Grain {
    const { centreX = 800, centreY = 400, ecart = 0, tailleMax = 3.5, montee = 8 } = this.opts;
    const z = zoneVisible();
    let x: number;
    let y: number;
    if (ecart > 0 && Math.random() < 0.6) {
      // plus dense dans le halo au-dessus du socle
      x = centreX + gauss() * ecart;
      y = centreY + gauss() * ecart * 0.8;
    } else {
      x = z.x0 + Math.random() * (z.x1 - z.x0);
      y = z.y0 + Math.random() * (z.y1 - z.y0);
    }
    if (!partout) y = z.y1 + 10;
    return {
      x,
      y,
      vx: (Math.random() - 0.5) * 6,
      vy: -montee * (0.3 + Math.random()),
      taille: 1 + Math.random() * tailleMax,
      phase: Math.random() * Math.PI * 2,
      freq: 0.6 + Math.random() * 1.8,
      alpha: 0.35 + Math.random() * 0.6,
    };
  }

  majEtDessiner(dt: number, t: number, intensite = 1): void {
    const z = zoneVisible();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.grains.length; i++) {
      const g = this.grains[i];
      g.x += (g.vx + Math.sin(t * 0.4 + g.phase) * 4) * dt;
      g.y += g.vy * dt;
      if (g.y < z.y0 - 20 || g.x < z.x0 - 40 || g.x > z.x1 + 40) {
        this.grains[i] = this.nouveau(false);
        continue;
      }
      const scint = 0.55 + 0.45 * Math.sin(t * g.freq * 2 + g.phase);
      ctx.globalAlpha = g.alpha * scint * intensite;
      const s = g.taille * 2.2;
      ctx.drawImage(this.sprite, g.x - s, g.y - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

function gauss(): number {
  return (Math.random() + Math.random() + Math.random() - 1.5) * 1.6;
}

// ── Flash plein écran (DOM) ──────────────────────────────────

const flash = document.getElementById('flash') as HTMLDivElement;

export function attendre(ms: number): Promise<void> {
  return new Promise((ok) => setTimeout(ok, ms));
}

/** Fait apparaître (opacite 1) ou disparaître (0) le voile plein écran. */
export async function voile(opacite: number, ms: number, fond?: string): Promise<void> {
  if (fond) flash.style.background = fond;
  flash.style.transition = `opacity ${ms}ms ease`;
  // force la prise en compte de la transition
  void flash.offsetWidth;
  flash.style.opacity = String(opacite);
  await attendre(ms);
}

export const VOILE_NOIR = '#000';
export const VOILE_BLEU = 'radial-gradient(circle at 50% 55%, #ffffff 0%, #d8f1ff 30%, #7cc8ff 70%, #3d8fe0 100%)';
export const VOILE_BLANC = '#fff';
