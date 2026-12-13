export interface Scene {
  demarrer(): void;
  /** Appelée à chaque image tant que la scène est active. */
  image?(dt: number, t: number): void;
  arreter(): void;
}

export type Etape = 'cadeau' | 'epee' | 'date' | 'video' | 'fin';

export const ui = document.getElementById('ui') as HTMLDivElement;

/** Crée un élément HTML à partir d'un bout de code. */
export function html<T extends HTMLElement = HTMLElement>(code: string): T {
  const t = document.createElement('template');
  t.innerHTML = code.trim();
  return t.content.firstElementChild as T;
}
