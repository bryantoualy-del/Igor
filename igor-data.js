const WEAPONS = {
  lame: { name: 'Lame de Faucongris', description: 'Épée longue magique', die: 8, type: 'tranchant', range: '1,50 m', versatile: true },
  marteau: { name: 'Marteau de Barakib', description: 'Marteau de guerre', die: 8, type: 'contondant', range: '1,50 m', versatile: true },
  hallebarde: { name: 'Hallebarde de campagne', description: 'Arme d’hast · deux mains', die: 10, type: 'tranchant', range: '3 m', twoHands: true },
  javeline: { name: 'Javeline', description: 'Arme de mêlée ou de lancer', die: 6, type: 'perforant', range: '1,50 m', thrownRange: '9–36 m' },
};

const BANNER_POWERS = {
  courage: { name: 'Marque de courage', duration: 100, text: 'Immunité à Effrayé pour Igor et ses alliés à 6 m de l’étendard · 10 min.' },
  ward: { name: 'Bouclier de l’étendard', duration: 10, text: 'Désavantage aux attaques à distance contre Igor et ses alliés à 6 m de l’étendard · 1 min.' },
};

function equipment(name, note, { art, qty = 1, active = true, attuned = false } = {}) {
  return { name, category: 'equipment', qty, active, attuned, image: art ? 'assets/' + art + '.webp' : '', note };
}

window.COMPANION_V3 = {
  id: 'igor',
  name: 'Igor Dragan',
  combatTab: 'combat',
  combatKey: 'igor-dragan-v1',
  inventorySeedVersion: 1,
  social: {
    scores: { FOR:20, DEX:10, CON:16, INT:8, SAG:10, CHA:14 },
    abilities: { FOR:5, DEX:0, CON:3, INT:-1, SAG:0, CHA:2 },
    saves: { FOR:8, DEX:0, CON:6, INT:-1, SAG:0, CHA:2 },
    skills: {
      Athlétisme:8, Acrobaties:0, Discrétion:0, Escamotage:0, Arcanes:-1, Histoire:-1,
      Investigation:-1, Nature:-1, Religion:-1, Dressage:0, Intuition:3, Médecine:0,
      Perception:3, Survie:3, Intimidation:5, Persuasion:8, Représentation:2, Tromperie:2,
    },
    extra: [
      ['Identité', '43 ans · Dorwine, Eredhen · Humain (variant) · Soldat · Loyal bon'],
      ['Passifs', 'Perception 13 · Intuition 13 · Investigation 9'],
      ['Langues & outils', 'Commun, orc · cartographie, dés, véhicules terrestres'],
      ['Maîtrises', 'Armes courantes et de guerre, toutes armures et boucliers · Persuasion experte · Désavantage en Discrétion avec le harnois'],
      ['Personnalité', 'Igor repère les issues et donne d’abord la parole à ceux qu’on interrompt. Il répond publiquement de ses ordres. Quand un proche est menacé, il tend à décider pour lui. Les récits bien racontés le convainquent trop vite.'],
      ['Liens', 'Mirelle, sa défunte épouse · Néra Darok et Malo, ses enfants, confiés à Agnès Sorel · Iria et Ren · Artorigus Eredhen, son commandant · Ysane Rouvier, son ancienne capitaine.'],
    ],
  },
  defaultItems: [
    equipment('Lame de Faucongris', 'Épée longue magique. +8, 1d8+5 tranchant ou 1d10+5 à deux mains. Portée 1,50 m. Portée sur soi, la lame donne l’avantage à l’initiative et empêche la surprise à 9 m selon les conditions de l’objet.', {art:'lame',attuned:true}),
    equipment('Marteau de Barakib', '+8, 1d8+5 contondant ou 1d10+5 à deux mains. Portée 1,50 m.'),
    equipment('Hallebarde de campagne', '+8, 1d10+5 tranchant, allonge 3 m, deux mains.'),
    equipment('Javelines', '+8, 1d6+5 perforant. Mêlée 1,50 m, lancer 9–36 m. Le stock de combat est dans Ressources.', {qty:4}),
    equipment('Harnois', 'CA 18, +1 avec le style Défense. Désavantage en Discrétion.'),
    equipment('Écu de Faucongris', 'Bouclier +1. Donne +3 CA au total pour une CA de 22. L’équiper ou le retirer demande une action.', {art:'ecu'}),
    equipment('Bottes des terres hivernales', 'Résistance au froid, neige et glace ignorées comme terrain difficile. Protègent jusqu’à −46 °C, ou −73 °C avec des vêtements épais.', {art:'bottes',attuned:true}),
    equipment('Étendard de la rune de guerre', 'Action pour déployer ou replier. Les deux pouvoirs demandent chacun une action bonus et récupèrent au repos. Déployé, révèle les créatures invisibles en vue dans un rayon de 6 m. Don de bataille : sphère de 150 m. Les bénéficiaires sont protégés de la peur et gagnent +1 en CA et aux jets d’attaque. Rituel de 8 h qui détruit la bannière.', {art:'etendard',attuned:true}),
    equipment('Arsenal sans fond', 'Réserve extradimensionnelle de 227 kg et 1,8 m³. Une interaction pour ranger ou sortir une arme ou l’étendard. Accès au compartiment principal par une action. Garder la lame hors de l’Arsenal pour bénéficier de son alerte.', {art:'arsenal'}),
    equipment('Matériel de patrouille', 'Corde de 15 m, soins, pitons, sifflet, carnet huilé, craie, moufles, manteau et 10 po.'),
  ],
};
