# Igor V1.1 · Conformité et recette

Référentiel [RPG Connect Ecosystem Standards V1.0.1](https://github.com/bryantoualy-del/RPG-Connect/tree/774eab7664fc1bf91ba8c54131671eb555c9368c/docs), daté du 18 décembre 2026.

| Source analysée | Commit de départ | Utilisation |
|---|---|---|
| Igor | `76441816b7e9` | Fiche, règles, sauvegardes et direction artistique |
| Brackmard | `6fdb94104486` | Référence martiale, dés et composants de combat |
| Kobe | `dafe92bf4826` | Tours partagés, reprise de connexion et stockage |
| RPG-Connect | `774eab7664fc` | Transport WebSocket, filtrage Table Libre et référentiel |
| Encounter | `bbbcbcca116a` | Liaison des participants, initiative et projection tactique |

## Matrice de conformité

| Document | Exigence appliquée à Igor | Réalisation |
|---|---|---|
| ECOSYSTEM | A1, A2 et A3 | Intégration ciblée d’Igor dans le bus et Encounter, priorité à Table Libre. Les salles restent en mémoire côté serveur. |
| ECOSYSTEM | A6, mutualisation progressive | Réemploi local des modules versionnés. À la baseline Brackmard épinglée ci-dessus, `dice-engine.js`, `companion-storage.js` et `rpg-multi-target-ui.js` correspondent exactement par empreinte Git aux fichiers embarqués par Igor. Les adaptations restent dans le dépôt d’Igor pour permettre une migration par lots. |
| PROTOCOL | Identité, rôles et données visibles | `igor` sur le réseau, `cc-igor` et `pj-igor` dans Encounter. Une fiche préexistante est réutilisée. Les projections partagent les PV, les états, la CA et les disponibilités d’action. L’initiative et les demandes de fin de tour sont relayées au MJ. |
| PROTOCOL | Reprise et unicité | Connexion de remplacement sans reconnexion automatique de l’onglet évincé, cache cibles et file réseau liés à l’URL et à la salle, état local conservé, demande de tour dédoublonnée. |
| GAME_STANDARDS | Règles natives et autorité locale | Profil guerrier 8, deux attaques par action, Fougue, dé de supériorité au toucher, écu 22/19, équipement, bannière et règles de repos d’Igor. Le nouveau parcours n’applique aucun dégât aux cibles d’Encounter. |
| UI_STANDARDS | Couleurs et gestes | Action or, bonus cyan, réaction magenta `#E879F9`, concentration verte. Résultat chiffré par composante et total à annoncer. Une commande de tour contextuelle. Cible choisie par ID et identité visuelle d’Igor conservée. |
| QA_CHECKLIST | « Un combat sans friction » | Navigateur avec interaction tactile simulée, référence paysage 1180 × 820, puis Encounter, bus local et plusieurs Companions. |

## Résultats de la recette indépendante

| Contrôle | Résultat |
|---|---|
| Igor seul, Chromium 131 tactile | 13 contrôles PASS. Naturels 1 et 20, critique et dé de supériorité, Fougue, économie, dégâts et PV temporaires, repos court et long, sauvegarde/relecture, javeline, écu, jet physique hors bornes. |
| Igor, Brackmard et Kobe avec Encounter et le bus canonique local | 21 contrôles PASS. Trois invitations et trois participants distincts. PV, CA, états et économie projetés. Initiative d’Igor 18, fin signalée une fois, avance MJ, reprise après coupure et remplacement d’onglet sans doublon. Aucune erreur JavaScript ou ressource locale en 404. |
| Ciblage et présentation | Trois gestes pour ouvrir, choisir et confirmer une attaque sur cible non présélectionnée. Deux gestes sur cible déjà choisie, un seul pour un naturel automatique avec cible déjà choisie. Annulation avant jet sans dépenser l’attaque. Une entrée locale de 10 dégâts et aucune mutation des PV ennemis d’Encounter. |
| Tablette simulée | À 1180 × 820 et 1180 × 746, le bouton Attaquer de 46 px reste visible en salle connectée, y compris pendant le tour partagé d’Igor. Aucun débordement horizontal. Réaction calculée en `#E879F9`. |
| Bus et références | RPG-Connect 15/15, Kobe 189/189 plus 19/19 pour la carte de résultat, Brackmard 20/20. |
| Encounter et autres Companions | 365/366 pour la suite principale, 6/7 pour les bridges et 33/33 pour V13, mêmes résultats à la baseline. Trois scénarios dédiés à la liaison Igor passent. |
| Écarts connus | QA-BASE-01 (parité des blobs) et QA-BASE-02 (scénario Samoth/Animation d’objets) reproduits à la baseline. Le mode de dés cinématique conserve un geste de fermeture au résultat d’initiative. |
| Limites de mesure | Safari et iPad Air 5 physiques, Samsung S7 FE physique, endurance et percentiles de performance non testés. La recette multi-Companions a été jouée en Table Libre sur le bus local. |

Aucun P0 ou P1 ouvert sur les parcours d’intégration recettés.

## Publication et retour arrière

Le bus canonique est déployé depuis `RPG-Connect/main`. La version de cette intégration répond `collective-2026-12-18-igor` sur `/health`. Encounter est publié par le workflow Pages de `main`. Igor est publié depuis `gh-pages`, au même commit que `main`.

En cas de retour arrière, annuler les commits de livraison sur les branches publiées avec des commits de revert. Pour le bus, vérifier les salles actives avant le déploiement. Un redémarrage du service efface les salles et files tactiques en mémoire.
