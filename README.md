# Projet Cloud Infrastructure 26-27 · Assignment 5

Equipe 4

## Liens

- App en ligne: <https://cloudinfra-2627-app-34791640140.europe-west1.run.app/>
- Repo GitHub: <https://github.com/julien040/app-exemple-gcp>
- Projet GCP: <https://console.cloud.google.com/welcome/new?orgonly=true&project=cloud-infrastructure-tp1>

## L'application

L'application est un simple site écrit avec Hono et TypeScript. Elle affiche les informations du dernier commit. Le code source est dans le répertoire `src/`.

Pour la lancer en local

```bash
npm install
npm run dev
```

## L'architecture

À chaque push, le pipeline CI/CD est déclenché par un trigger Cloud Build. Il exécute les étapes suivantes :

- Un test qui échoue arrête le pipeline : aucune image n'est poussée, la révision en ligne ne change pas.
- Build de l'image Docker et push dans Artifact Registry.
- Déploiement de l'image sur Cloud Run : chaque commit produit une image taguée par son SHA et une révision Cloud Run. Le rollback consiste à remettre 100 % du trafic sur une révision précédente.

```mermaid
flowchart TB
    dev["👩‍💻 Développeur"] -- "git push main" --> gh["GitHub<br/>julien040/app-exemple-gcp"]

    subgraph gcp["GCP : cloud-infrastructure-tp1 (europe-west1)"]
        trigger["Trigger deploy-main<br/>push sur ^main$<br/>SA cloudbuild-deployer"]

        subgraph cb["Cloud Build"]
            direction TB
            s1["Étape 1 : test<br/>npm ci + npm test"] --> s2["Étape 2 : commit-info<br/>git log -1 → commit.txt"]
            s2 --> s3["Étape 3 : build<br/>docker build :SHORT_SHA + :latest"]
            s3 --> s4["Étape 4 : push"]
            s4 --> s5["Étape 5 : deploy<br/>gcloud run deploy"]
        end

        ar[("Artifact Registry<br/>cloudinfra-2627<br/>image cloudinfra-2627-app")]

        subgraph run["Cloud Run"]
            direction TB
            rN["cloudinfra-2627-app<br/>Révision N (nouveau commit)"]
            rN1["cloudinfra-2627-app<br/>Révision N-1 (rollback)"]
        end

        logs["Cloud Logging"]
    end

    gh  --> trigger
    trigger --> s1
    s4 -- "image taguée SHA" --> ar
    s5 -- "nouvelle révision" --> run
    ar -. "pull image" .-> run
    cb -. "logs de build" .-> logs
    run -. "logs applicatifs" .-> logs
    user["🌐 Utilisateur"] -- "HTTPS" --> run
```

## Mise en place sur GCP

Tout a été fait depuis la console GCP. Les ressources sont dans le projet `cloud-infrastructure-tp1`, région `europe-west1`.

| Ressource | Nom |
|---|---|
| Dépôt Artifact Registry | `cloudinfra-2627` |
| Service Cloud Run | `cloudinfra-2627-app` |
| Compte de service du pipeline | `cloudbuild-deployer` |
| Trigger Cloud Build | `deploy-main` |
| Connexion GitHub | `github-julien` |

### APIs

On a activé les APIs Cloud Build, Cloud Run, Artifact Registry et Secret Manager (utilisée par la connexion GitHub) depuis API et services → Bibliothèque.

### Artifact Registry

Le dépôt Docker `cloudinfra-2627` est dans la même région que Cloud Run, pour ne pas payer de transfert entre régions. Une règle de nettoyage ne garde que les 5 dernières images.

![Artifact Registry](docs/screenshots/01.png)

### Compte de service

Le pipeline tourne avec un compte de service dédié, `cloudbuild-deployer`, plutôt qu'avec le compte par défaut qui a trop de droits. Il a seulement les rôles dont il a besoin :

| Rôle | Pourquoi |
|---|---|
| Administrateur Cloud Run | déployer et rendre le service public |
| Utilisateur du compte de service | lancer le service avec son compte d'exécution |
| Éditeur Artifact Registry | pousser l'image |
| Rédacteur de journaux | écrire les logs de build |

![Rôles IAM](docs/screenshots/02.png)

### Connexion GitHub

Dans Cloud Build → Dépôts (2e génération), on a créé la connexion `github-julien` en `europe-west1`. Elle installe l'application Google Cloud Build sur GitHub, limitée au repo `app-exemple-gcp`. Le token est stocké par Google dans Secret Manager : il n'y a aucun secret dans le repo.

![Connexion GitHub](docs/screenshots/03.png)

### Trigger

Le trigger `deploy-main` se lance à chaque push sur `main` (regex `^main$`). Il utilise le fichier `cloudbuild.yaml` du repo et le compte de service `cloudbuild-deployer`. Les autres branches ne déclenchent rien.

Le service Cloud Run n'a pas été créé à la main : c'est le premier déploiement du pipeline qui l'a créé.

![Trigger](docs/screenshots/04.png)

## Le pipeline

Le pipeline est dans [cloudbuild.yaml](cloudbuild.yaml). Il a 5 étapes :

1. `test` : `npm ci` puis `npm test`. Si un test échoue, le build s'arrête.
2. `commit-info` : `git log -1` écrit le SHA, l'auteur, la date et le message du commit dans `commit.txt`. C'est ce que la page affiche.
3. `build` : construit l'image avec le [Dockerfile](Dockerfile), taguée `:$SHORT_SHA` et `:latest`.
4. `push` : pousse l'image dans Artifact Registry.
5. `deploy` : déploie l'image `:$SHORT_SHA` sur Cloud Run, ce qui crée une nouvelle révision.

Chaque image est taguée avec le SHA du commit. On sait donc toujours quel code tourne, et on peut revenir à n'importe quelle version. La page affiche aussi la révision Cloud Run (variable `K_REVISION`), ce qui permet de vérifier un déploiement ou un rollback directement dans le navigateur.

Les logs de build vont dans Cloud Logging, à côté des logs de l'application.

![Historique des builds](docs/screenshots/05.png)

![Détail d'un build](docs/screenshots/06.png)

![Images taguées par SHA](docs/screenshots/07.png)

## Test d'échec du pipeline

Pour vérifier qu'un code cassé n'est jamais déployé, on a poussé exprès une erreur de syntaxe (commit `86355ee`) : une parenthèse manquante dans `src/app.tsx`.

```diff
-app.get('/health', (c) => c.text('ok'))
+app.get('/health', (c) => c.text('ok')
```

L'étape 1 (`test`) échoue, car les tests ne peuvent pas charger le fichier :

```text
$ npm test
Error: Transform failed with 1 error:
src/app.tsx:51:0: ERROR: Expected ")" but found end of file
ℹ tests 1
ℹ pass 0
ℹ fail 1
```

`npm test` renvoie le code 1. Cloud Build s'arrête donc à cette étape et ne lance pas les étapes `build`, `push` et `deploy`. Aucune image n'est poussée, aucune révision Cloud Run n'est créée, et la version en ligne reste la précédente. Le commit suivant corrige l'erreur et le pipeline redéploie normalement.

On peut reproduire l'échec en local :

```bash
git checkout 86355ee
npm test   # échoue, code de sortie 1
git checkout main
```

## Versioning et rollback

Chaque commit sur `main` crée une nouvelle révision Cloud Run, avec sa propre image.

On a testé le rollback et ça marche. Avant, la révision `cloudinfra-2627-app-00002-kpx` (commit `f8d8297`) recevait tout le trafic :

![Page avant rollback](docs/screenshots/10-before-rollback.png)

Dans Cloud Run → `cloudinfra-2627-app` → Révisions → Gérer le trafic, on a mis 100 % du trafic sur la révision précédente, `cloudinfra-2627-app-00001-fgl` :

![Révisions](docs/screenshots/08.png)

La page est tout de suite revenue à l'ancienne version (commit `d5f7b5f`, avant l'ajout du style), sans nouveau build :

![Page après rollback](docs/screenshots/09-after-rollback.png)

Pour revenir à la normale, on remet le trafic sur la dernière révision. Sinon, les déploiements suivants ne reçoivent pas de trafic.

## Gestion des ressources

- Cloud Run avec 0 instance minimum : rien ne tourne quand il n'y a pas de trafic.
- 2 instances maximum : le coût reste limité en cas de pic.
- Artifact Registry ne garde que les 5 dernières images.
- Tout est dans la même région (`europe-west1`).

Le projet reste dans les quotas gratuits de Cloud Build, Cloud Run et Artifact Registry.

### Nettoyage

Après la correction, on supprime tout depuis la console : le service Cloud Run, le trigger, le dépôt Artifact Registry et le compte de service. Ou plus simplement, on supprime le projet (IAM et administration → Paramètres → Arrêter).

## Travail en équipe

Nous nous sommes réunis à plusieurs reprises pour discuter de l'architecture et de la mise en place. Ce dépôt contient la version finale du projet : les essais et prototypes réalisés en amont n'y figurent pas.
