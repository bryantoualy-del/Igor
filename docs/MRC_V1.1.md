# Igor — candidat MRC V1.1

Branche de validation, basée sur `1095117f74388a3cfe0e37c7be60bf00688fa91a`. Aucun déploiement ni fusion demandé.

- MRC-01 : correction des sept réserves natives (courant et maximum), PV, PV temporaires, CA, économie d'actions, ressources et durées propres aux capacités. Correction distincte de l'exécution d'une capacité, sans jet ni effet de combat. Conditions personnelles éditables.
- MRC-02 : non applicables au profil martial Igor (ni emplacement de sorts ni grimoire natif).
- MRC-03 : commandes rapides et panneau d'édition ; style Igor existant conservé.
- MRC-04 : persistance des maxima et valeurs, journal et mécanismes de synchronisation existants. En Guidé, les corrections prises en charge utilisent la demande de correction existante, sans mutation locale anticipée. Les champs non pris en charge par le contrat restent éditables en Table Libre ; aucune extension du serveur/Encounter.

## MRC-05 — Validation actuelle

`node --test tests/mrc.test.cjs` : 8 scénarios automatisés (réserves, limites, économie d'action, durées et conditions, coût et repos natifs, rechargement, chemin Guidé, transaction en cours et stockage en échec). Syntaxe JavaScript vérifiée avec `node --check`.

Tests VM Node, avec interface, connexion et stockage simulés. Le rendu sur tablette réelle, la validation graphique et les échanges Encounter/bus réels restent à vérifier avant fusion et déploiement. La conformité intégrale en Guidé des champs hors contrat n'est pas revendiquée.
