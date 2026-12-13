// Effets « lumière du temps » façon Ocarina of Time :
//  - Aurore : rideaux verticaux de lumière bleue qui montent du socle
//  - Traits : fines traînées blanches qui filent vers le haut
//  - eclat() : étoile lumineuse avec longue traînée horizontale
//  - Tunnel : faisceaux, particules et zones de lumière qui foncent vers nous
import { ctx, vue } from './fx';

const alea = (a: number, b: number) => a + Math.random() * (b - a);

// ── Textures pré-calculées ───────────────────────────────────

/**
 * Texture calculée pixel par pixel : fn(u, v) → [r, g, b, a] avec u, v ∈ [0, 1].
 * (Évite les reflets colorés parasites des masques successifs sur des zones très transparentes.)
 */
function texture(w: number, h: number, fn: (u: number, v: number) => [number, number, number, number]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  const img = x.createImageData(w, h);
  const d = img.data;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const [r, g, b, a] = fn((i + 0.5) / w, (j + 0.5) / h);
      const k = (j * w + i) * 4;
      d[k] = r;
      d[k + 1] = g;
      d[k + 2] = b;
      d[k + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** Interpolation linéaire entre des paliers [position, valeur]. */
function paliers(t: number, p: [number, number][]): number {
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (t <= p[i][0]) {
      const [t0, v0] = p[i - 1];
      const [t1, v1] = p[i];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    }
  }
  return p[p.length - 1][1];
}

const cloche = (t: number, largeur: number) => Math.exp(-(((t - 0.5) / largeur) ** 2));
const melange = (a: number, b: number, k: number) => a + (b - a) * k;

/** Rideau d'aurore : bande verticale striée, fondue sur tous les bords. */
function texturerRideau(): HTMLCanvasElement {
  const stries = Array.from({ length: 14 }, () => ({
    u: 0.5 + (Math.random() + Math.random() - 1) * 0.28,
    l: alea(0.012, 0.035),
    v0: alea(-0.2, 0.4),
    v1: alea(0.6, 1.2),
    a: alea(0.3, 0.7),
  }));
  return texture(64, 512, (u, v) => {
    const cote = cloche(u, 0.24);
    const vertical = paliers(v, [[0, 0], [0.3, 0.75], [0.7, 1], [1, 0]]);
    let strie = 0;
    for (const s of stries) {
      if (v < s.v0 || v > s.v1) continue;
      const k = (v - s.v0) / (s.v1 - s.v0);
      strie += s.a * Math.exp(-(((u - s.u) / s.l) ** 2)) * paliers(k, [[0, 0], [0.45, 1], [1, 0]]);
    }
    strie = Math.min(1, strie);
    const a = (0.5 * cote + strie * 0.8 * cote) * vertical;
    return [melange(80, 205, strie), melange(160, 232, strie), 255, a];
  });
}

/** Rai de lumière du plafond : doux sur les côtés, s'efface vers le bas. */
function texturerPuits(): HTMLCanvasElement {
  return texture(64, 256, (u, v) => [235, 240, 255, cloche(u, 0.26) * paliers(v, [[0, 0.9], [0.6, 0.55], [1, 0]])]);
}

/**
 * Faisceau du tunnel, couché à l'horizontale : queue à gauche (transparente),
 * tête à droite (lumineuse, pointe douce) ; halo coloré + cœur blanc.
 */
function texturerFaisceau(couleur: [number, number, number], halo: number, coeur: number): HTMLCanvasElement {
  return texture(256, 64, (u, v) => {
    const long = paliers(u, [[0, 0], [0.55, 0.3], [0.86, 1], [0.95, 0.7], [1, 0]]);
    const h = cloche(v, halo);
    const c = cloche(v, coeur);
    return [melange(couleur[0], 248, c), melange(couleur[1], 252, c), melange(couleur[2], 255, c), long * Math.max(h * 0.7, c)];
  });
}

/** Nuage de lumière doux et irrégulier (une « zone de lumière » du tunnel). */
function texturerZone(couleur: string): HTMLCanvasElement {
  const T = 256;
  const c = document.createElement('canvas');
  c.width = c.height = T;
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const r = alea(30, 90);
    const px = T / 2 + (Math.random() - 0.5) * (T - 2 * r) * 0.8;
    const py = T / 2 + (Math.random() - 0.5) * (T - 2 * r) * 0.8;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(${couleur},${alea(0.12, 0.25)})`);
    g.addColorStop(1, `rgba(${couleur},0)`);
    x.fillStyle = g;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  return c;
}

let _rideaux: HTMLCanvasElement[] | null = null;
let _zones: HTMLCanvasElement[] | null = null;
let _puits: HTMLCanvasElement | null = null;
let _faisceaux: { large: HTMLCanvasElement; fin: HTMLCanvasElement } | null = null;
export const texturePuits = () => (_puits ??= texturerPuits());
const faisceaux = () => (_faisceaux ??= { large: texturerFaisceau([80, 140, 255], 0.2, 0.05), fin: texturerFaisceau([170, 205, 255], 0.28, 0.12) });
const rideaux = () => (_rideaux ??= [texturerRideau(), texturerRideau(), texturerRideau()]);
const zones = () => (_zones ??= ['50,90,255', '90,135,255', '150,180,255', '70,75,230'].map(texturerZone));

// ── Aurore : rideaux verticaux (repère scène) ────────────────

export class Aurore {
  private bandes = Array.from({ length: 26 }, (_, i) => {
    const cote = i % 2 ? 1 : -1;
    const rang = Math.floor(i / 2) / 13; // 0 = près de l'épée, 1 = loin
    return {
      rang,
      dx: cote * (rang * 760 + alea(0, 50)),
      largeur: alea(40, 140) * (1 - rang * 0.4),
      hauteur: alea(700, 1100),
      phase: alea(0, 6.28),
      freq: alea(0.4, 1.3),
      tex: Math.floor(Math.random() * 3),
    };
  });

  /** intensite 0 → 1 : les rideaux apparaissent du centre vers les bords. */
  dessiner(t: number, x0: number, y0: number, intensite: number): void {
    if (intensite <= 0.01) return;
    const tex = rideaux();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.bandes) {
      const visible = Math.min(1, Math.max(0, (intensite * 1.25 - b.rang) * 3));
      if (visible <= 0) continue;
      const ondule = 0.55 + 0.45 * Math.sin(t * b.freq + b.phase);
      ctx.globalAlpha = visible * ondule * (0.35 + 0.65 * intensite);
      const x = x0 + b.dx * (0.35 + 0.65 * intensite) + Math.sin(t * 0.3 + b.phase) * 18;
      const h = b.hauteur * (0.5 + 0.5 * intensite);
      ctx.drawImage(tex[b.tex], x - b.largeur / 2, y0 - h, b.largeur, h * 1.3); // le bas fondu passe sur le socle
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

// ── Traits : traînées qui montent (repère scène) ─────────────

interface Trait {
  x: number;
  y: number;
  v: number;
  long: number;
  vie: number;
}

export class Traits {
  private liste: Trait[] = [];

  emettre(dt: number, x0: number, y0: number, intensite: number, etendue: number): void {
    const n = dt * 40 * intensite;
    for (let i = 0; i < Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i++) {
      this.liste.push({
        x: x0 + (Math.random() + Math.random() - 1) * etendue,
        y: y0 - Math.random() * 500,
        v: alea(700, 1500),
        long: alea(40, 160),
        vie: alea(0.5, 1),
      });
    }
  }

  majEtDessiner(dt: number): void {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = this.liste.length - 1; i >= 0; i--) {
      const p = this.liste[i];
      p.vie -= dt;
      p.y -= p.v * dt;
      if (p.vie <= 0) {
        this.liste[i] = this.liste[this.liste.length - 1];
        this.liste.pop();
        continue;
      }
      const a = Math.min(1, p.vie * 2.5);
      ctx.strokeStyle = `rgba(90,170,255,${0.35 * a})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y + p.long);
      ctx.stroke();
      ctx.strokeStyle = `rgba(235,245,255,${0.9 * a})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}

// ── Éclat en étoile (repère scène) ───────────────────────────

export function eclat(x: number, y: number, taille: number, alpha: number): void {
  if (alpha <= 0.01) return;
  ctx.globalCompositeOperation = 'lighter';
  // cœur
  const g = ctx.createRadialGradient(x, y, 0, x, y, taille);
  g.addColorStop(0, `rgba(255,255,255,${alpha})`);
  g.addColorStop(0.15, `rgba(190,225,255,${alpha * 0.8})`);
  g.addColorStop(0.5, `rgba(70,150,255,${alpha * 0.25})`);
  g.addColorStop(1, 'rgba(50,120,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - taille, y - taille, taille * 2, taille * 2);
  // longue traînée horizontale + petite verticale
  for (const [lx, ly, a] of [
    [taille * 8, taille * 0.09, 1.3],
    [taille * 0.07, taille * 1.8, 0.7],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(lx, ly);
    const s = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    s.addColorStop(0, `rgba(220,240,255,${alpha * a})`);
    s.addColorStop(0.3, `rgba(90,170,255,${alpha * a * 0.5})`);
    s.addColorStop(1, 'rgba(60,140,255,0)');
    ctx.fillStyle = s;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';
}

// ── Tunnel : faisceaux, particules et zones de lumière qui foncent vers nous (repère écran) ──

type Genre = 'faisceau' | 'trait' | 'particule' | 'zone';

interface Objet {
  genre: Genre;
  x: number; // position latérale (unités monde)
  y: number;
  z: number; // profondeur : 1 = loin, ~0 = sur nous
  long: number; // longueur de la traînée (en profondeur)
  taille: number;
  tex: number;
  vitesse: number; // multiplicateur propre (parallaxe)
}

const COMPTES: Record<Genre, number> = { faisceau: 90, trait: 170, particule: 160, zone: 16 };
const PROCHE = 0.06;

export class Tunnel {
  private objets: Objet[] = [];
  /** dernier point de fuite utilisé (pour enchaîner deux scènes sans saut) */
  cx = -1;
  cy = -1;

  constructor() {
    for (const genre of Object.keys(COMPTES) as Genre[]) {
      for (let i = 0; i < COMPTES[genre]; i++) this.objets.push(this.nouveau(genre, true));
    }
  }

  private nouveau(genre: Genre, partout: boolean): Objet {
    const ang = alea(0, Math.PI * 2);
    // les faisceaux et traits passent autour de nous, pas en plein centre
    const rayon = genre === 'zone' ? alea(0.1, 1.6) : genre === 'particule' ? alea(0.05, 2.2) : alea(0.35, 2.4);
    return {
      genre,
      x: Math.cos(ang) * rayon,
      y: Math.sin(ang) * rayon,
      z: partout ? alea(PROCHE, 1) : alea(0.85, 1),
      long: genre === 'faisceau' ? alea(0.25, 0.55) : genre === 'trait' ? alea(0.08, 0.25) : 0.04,
      taille: genre === 'faisceau' ? alea(0.05, 0.13) : genre === 'zone' ? alea(1.2, 2.6) : genre === 'trait' ? alea(0.006, 0.014) : alea(0.008, 0.022),
      tex: Math.floor(Math.random() * 4),
      vitesse: genre === 'zone' ? alea(0.45, 0.7) : genre === 'trait' ? alea(1.2, 1.7) : alea(0.8, 1.2),
    };
  }

  /**
   * opacite : visibilité globale ; vitesse : 0 = on avance doucement, 1 = on fonce.
   * (cx, cy) : point de fuite à l'écran ; coeurForce : intensité de la lumière au centre.
   */
  majEtDessiner(dt: number, _t: number, opacite: number, vitesse: number, cx = vue.w / 2, cy = vue.h / 2, coeurForce = 1, assombrir = 0): void {
    if (opacite <= 0.01) return;
    this.cx = cx;
    this.cy = cy;
    const K = Math.min(vue.w, vue.h) * 0.5; // focale
    const R = Math.hypot(vue.w, vue.h) * 0.6;
    const avance = (0.1 + 1.7 * vitesse) * dt;
    const etire = 0.3 + 0.7 * vitesse; // traînées plus longues quand on fonce

    // fond bleu fixe
    ctx.globalAlpha = opacite;
    const fond = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    fond.addColorStop(0, '#3a74ec');
    fond.addColorStop(0.4, '#1a48b4');
    fond.addColorStop(1, '#071848');
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, vue.w, vue.h);
    // assombrit le fond seulement (les faisceaux restent lumineux)
    if (assombrir > 0) {
      ctx.fillStyle = `rgba(3,10,40,${assombrir})`;
      ctx.fillRect(0, 0, vue.w, vue.h);
    }
    ctx.globalCompositeOperation = 'lighter';

    // du plus loin au plus proche
    this.objets.sort((a, b) => b.z - a.z);
    const tz = zones();
    ctx.lineCap = 'round';

    for (let i = 0; i < this.objets.length; i++) {
      const o = this.objets[i];
      o.z -= avance * o.vitesse;
      if (o.z < PROCHE) {
        this.objets[i] = this.nouveau(o.genre, false);
        continue;
      }
      // fondu à l'horizon, et quand l'objet arrive sur nous (pas de gros blocs plein écran)
      const apparait = Math.min(1, (1 - o.z) * 5, (o.z - PROCHE) * 5);
      const hx = cx + (o.x / o.z) * K;
      const hy = cy + (o.y / o.z) * K;

      if (o.genre === 'zone') {
        const s = (o.taille / o.z) * K;
        const pres = Math.min(1, (o.z - PROCHE) * 4); // s'efface en nous traversant
        ctx.globalAlpha = opacite * apparait * pres * 0.4;
        ctx.drawImage(tz[o.tex], hx - s / 2, hy - s / 2, s, s);
        continue;
      }

      if (o.genre === 'particule') {
        const s = Math.min(3.5, Math.max(0.6, (o.taille / o.z) * K));
        ctx.globalAlpha = opacite * apparait;
        const zq = o.z + o.long * etire;
        const qx = cx + (o.x / zq) * K;
        const qy = cy + (o.y / zq) * K;
        ctx.strokeStyle = 'rgba(230,242,255,0.9)';
        ctx.lineWidth = s;
        ctx.beginPath();
        ctx.moveTo(qx, qy);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        continue;
      }

      // faisceaux et traits : texture douce étirée de la queue (loin) à la tête (proche)
      const zq = o.z + o.long * etire;
      const qx = cx + (o.x / zq) * K;
      const qy = cy + (o.y / zq) * K;
      const lg = Math.hypot(hx - qx, hy - qy);
      if (lg < 1) continue;
      const tf = faisceaux();
      const large = o.genre === 'faisceau';
      // jamais plus large qu'un tiers de sa longueur : pas d'éventail écrasé
      const epaisseur = Math.min(lg * 0.33, large ? Math.min(70, Math.max(6, (o.taille / o.z) * K * 2.2)) : Math.min(9, Math.max(3, (o.taille / o.z) * K * 5)));
      ctx.save();
      ctx.translate(qx, qy);
      ctx.rotate(Math.atan2(hy - qy, hx - qx));
      ctx.globalAlpha = opacite * apparait * (large ? 0.75 : 1);
      ctx.drawImage(large ? tf.large : tf.fin, 0, -epaisseur / 2, lg * 1.1, epaisseur);
      ctx.restore();
    }

    // lumière au point de fuite
    ctx.globalAlpha = 1;
    const coeur = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.45);
    coeur.addColorStop(0, `rgba(255,255,255,${0.75 * opacite * coeurForce})`);
    coeur.addColorStop(0.3, `rgba(140,175,255,${0.3 * opacite * coeurForce})`);
    coeur.addColorStop(1, 'rgba(90,160,255,0)');
    ctx.fillStyle = coeur;
    ctx.fillRect(0, 0, vue.w, vue.h);
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** Le même tunnel sert à la sortie de l'épée puis à l'écran de la date : il continue sans coupure. */
export const tunnelDuTemps = new Tunnel();
