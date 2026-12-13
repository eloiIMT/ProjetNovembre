// Découpe le passage du concert et le prépare pour le web.
// Usage :  npm run cut-video -- "C:\chemin\vers\concert-complet.mp4" [debut] [fin]
//   debut / fin en secondes ou en mm:ss.s  (défaut : 03:29.5 → 04:04.8)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import ffmpeg from 'ffmpeg-static';

const SORTIE = 'public/assets/video/concert.mp4';

function secondes(v) {
  if (v.includes(':')) {
    const [m, s] = v.split(':');
    return Number(m) * 60 + Number(s);
  }
  return Number(v);
}

const [entree, debutArg = '03:29.5', finArg = '04:04.8'] = process.argv.slice(2);

if (!entree || !existsSync(entree)) {
  console.error(`\nIndique la vidéo complète du concert :\n  npm run cut-video -- "C:\\chemin\\vers\\concert.mp4"\n${entree ? `\nFichier introuvable : ${entree}\n` : ''}`);
  process.exit(1);
}

const debut = secondes(debutArg);
const duree = secondes(finArg) - debut;
if (!(duree > 0)) {
  console.error('La fin doit être après le début.');
  process.exit(1);
}

mkdirSync('public/assets/video', { recursive: true });
console.log(`Découpe de ${debut}s à ${debut + duree}s (${duree.toFixed(1)}s) → ${SORTIE}`);

// Réencodage (et non copie) pour couper pile au dixième de seconde, en H.264/AAC lisible partout.
const r = spawnSync(
  ffmpeg,
  [
    '-y', '-hide_banner', '-loglevel', 'warning', '-stats',
    '-ss', String(debut), '-i', entree, '-t', String(duree),
    '-vf', "scale='min(1920,iw)':-2",
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart',
    SORTIE,
  ],
  { stdio: 'inherit' },
);

if (r.status !== 0) {
  console.error('ffmpeg a échoué.');
  process.exit(r.status ?? 1);
}
console.log('Terminé ✔');
