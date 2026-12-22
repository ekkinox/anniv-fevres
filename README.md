# anniv-fevres

Calendrier des anniversaires de la famille, publié sur GitHub Pages.

## Ajouter ou modifier un anniversaire

Tout se passe dans [`anniversaires.txt`](anniversaires.txt) : une ligne par personne, au format `JJ/MM/AAAA  Prénom Nom` (année facultative).

```
30/12/1984  Jonathan Vuillemin
```

L'ordre n'a pas d'importance, les lignes qui commencent par `#` sont ignorées. On peut éditer le fichier directement sur GitHub (icône crayon) : le site se met à jour au commit suivant.

## En local

```sh
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 (le fichier ne peut pas être ouvert en `file://`, le navigateur bloque la lecture de `anniversaires.txt`).

## Publication

Settings → Pages → Source : *Deploy from a branch*, branche `main`, dossier `/ (root)`.
