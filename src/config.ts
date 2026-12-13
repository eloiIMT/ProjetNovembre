// ─────────────────────────────────────────────────────────────
//  TOUT CE QUI SE REMPLACE EST ICI.
//  Les chemins sont relatifs au dossier `public/` :
//  'assets/sons/x.mp3'  =  fichier  public/assets/sons/x.mp3
//  Un fichier absent ne plante rien : l'étape continue sans lui.
// ─────────────────────────────────────────────────────────────

export const config = {
  // ── Le concert ────────────────────────────────────────────
  concert: {
    // mois : 1 = janvier … 11 = novembre
    annee: 2027,
    mois: 11,
    jour: 13,
    heure: 20,
    minute: 0,
    lieu: 'Philharmonie de Paris',
  },

  // ── Écran 1 : le cadeau ───────────────────────────────────
  // La boîte ouverte (1010×855) et son couvercle (1088×577), fond transparent.
  // Le couvercle est posé sur la boîte par le CSS (.cadeau .couvercle) : à revoir si vous changez les images.
  cadeau: {
    boite: 'assets/cadeau/boite.png',
    couvercle: 'assets/cadeau/couvercle.png',
    etiquette: 'assets/cadeau/étiquette.png', // accrochée sur la face avant (position : .cadeau .etiquette dans style.css)
    // hauteur d'où jaillit la lumière (milieu de l'ouverture), en part de l'image de la boîte (0 = haut, 1 = bas)
    sortieLumiere: 0.27,
  },

  // ── Écran 2 : le Temple du Temps ──────────────────────────
  scene: {
    fondHaut: 'assets/scene/fond-haut.png', // 1600×900, transparent sous la ligne 528
    socleBas: 'assets/scene/socle-bas.jpg', // bande du bas (lignes 528 → 900), recadrée
    epee: 'assets/scene/epee.png',
    // Placement de l'épée dans la scène (unités = pixels de l'image 1600×900)
    epeeHauteur: 400, // hauteur affichée de l'épée
    epeeEnfoncee: 0.36, // part de l'épée cachée dans le socle au départ (0 → 1)
    ligneSocle: 528, // ligne où l'épée entre dans le socle
    tirages: 4, // nombre de bons tirages pour la sortir
    aideMain: 'assets/ui/main.png', // icône de l'aide « glisse vers le haut »
    // Jade, dans la scène de l'épée. Deux versions (pour comparer : ?etape=epee&fantome=cote) :
    //  'aide' : debout derrière le socle, opaque, les mains sur la garde : elle soulève l'épée avec nous
    //  'cote' : fantôme translucide, à gauche ou à droite au hasard, à chaque tirage (plus longtemps au dernier)
    fantomeMode: 'aide' as 'aide' | 'cote',
    fantome: 'assets/cadeau/fantome.png', // (cote)
    jade: 'assets/cadeau/sansepee.png', // (aide) Jade sans l'épée : l'épée de la scène prend sa place
    jadeMain: 'assets/cadeau/main.png', // (aide) sa main, redessinée DEVANT l'épée
    jadeMainPos: [383, 576], // (aide) où est cette main dans l'image de Jade (pixels, coin haut-gauche)
    jadeDecalage: [1, 15], // (aide) décalage de Jade [droite, bas] en unités scène, pour que l'épée cache bien le trou
    fantomeTaille: 0.55, // (cote) hauteur, en part de la hauteur de l'écran
    fantomeOpacite: 0.45,
    fantomeDuree: 0.9, // secondes visibles après un tirage
    fantomeDureeFinale: 3.5, // … et après le dernier, qui sort l'épée
  },

  // ── Écran 3 : la date ─────────────────────────────────────
  // Police Hylia Serif : déposez le fichier (.otf/.ttf/.woff2) et mettez son chemin ici.
  // Tant qu'il n'y en a pas, la police Cinzel sert de remplacement.
  police: 'assets/fonts/HyliaSerif.otf',
  dureeDefilement: 10, // secondes

  // ── Écran 4 : la vidéo ────────────────────────────────────
  // `npm run cut-video -- chemin/vers/concert-complet.mp4` crée ce fichier déjà découpé.
  // Si vous mettez plutôt la vidéo complète, réglez debut/fin (en secondes).
  video: {
    fichier: 'assets/video/concert.mp4',
    debut: 0,
    fin: null as number | null, // null = jusqu'au bout du fichier
  },

  // ── Écran 5 : la fin ──────────────────────────────────────
  // Affichée en plein écran ; sur téléphone tenu droit, elle est tournée d'un quart de tour
  // pour occuper tout l'écran (on tourne le téléphone pour la voir).
  imageFin: 'assets/cadeau/imagefin.jpeg',

  // ── Sons (mp3, ogg, m4a…) ─────────────────────────────────
  sons: {
    cadeau: 'assets/sons/cadeau.mp3', // bruit de boîte qui s'ouvre (papier froissé puis couvercle)
    musiqueTemple: 'assets/sons/temple.mp3', // thème du Temple du Temps, pendant la scène de l'épée
    // un cri de Link par tirage, dans l'ordre ; le DERNIER sert pour le tirage qui sort l'épée
    efforts: ['assets/sons/link1.mp3', 'assets/sons/link2.mp3', 'assets/sons/link3.mp3', 'assets/sons/link4.mp3'],
    pull: 'assets/sons/pull.mp3', // bruit d'épée à chaque tirage
    epee: 'assets/sons/epee.mp3', // bruitage de l'épée qui sort
    sortie: 'assets/sons/sortie.mp3', // musique de cinématique quand l'épée sort pour de bon
    tic: 'assets/sons/clock.m4a', // un « tic » par jour qui défile (on n'en joue qu'un extrait, voir `extraits`)
    imageFin: 'assets/sons/item.mp3', // « Item Acquired » quand l'image de fin apparaît
  },
  // volume de chaque son (1 = volume du fichier)
  volumes: {
    musiqueTemple: 0.6,
    efforts: 0.5, // cris de Link
    pull: 0.45, // épée à chaque tirage
    epee: 0.5, // épée qui sort
    sortie: 0.85,
    tic: 2,
  } as Partial<Record<string, number>>,
  // ne jouer qu'un morceau d'un son : [début, durée] en secondes
  extraits: {
    tic: [3.4, 0.2], // un seul tic de l'horloge (clock.m4a en contient une dizaine)
  } as Partial<Record<string, [number, number]>>,
};

export type NomSon = Exclude<keyof typeof config.sons, 'efforts'>;
