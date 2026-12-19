#!/usr/bin/env bash
# Prépare les données routières OSRM pour toute la zone Recycle : Alsace + Franche-Comté
# (Belfort, Montbéliard...). Résultat : osrm-data/zone-recycle.osrm*
#
# Prérequis : docker, curl, et osmium-tool (Debian/Ubuntu : apt install osmium-tool ;
# macOS : brew install osmium-tool).
# Usage, depuis la racine du dépôt : ./scripts/preparer-osrm.sh
# Puis dans .env : OSRM_FICHIER=zone-recycle, et redémarrer le service osrm.
set -euo pipefail

DOSSIER="${1:-osrm-data}"
REGIONS=(alsace franche-comte)
SOURCE="https://download.geofabrik.de/europe/france"
IMAGE="osrm/osrm-backend"

command -v osmium >/dev/null || { echo "osmium-tool manquant (apt install osmium-tool / brew install osmium-tool)"; exit 1; }
command -v docker >/dev/null || { echo "docker manquant"; exit 1; }
mkdir -p "$DOSSIER"

fichiers=()
for r in "${REGIONS[@]}"; do
  f="$DOSSIER/$r-latest.osm.pbf"
  echo "Téléchargement $r..."
  curl -fL --retry 3 -o "$f" "$SOURCE/$r-latest.osm.pbf"
  fichiers+=("$f")
done

echo "Fusion des régions..."
osmium merge "${fichiers[@]}" -o "$DOSSIER/zone-recycle.osm.pbf" --overwrite

echo "Préparation OSRM (plusieurs minutes)..."
docker run --rm -v "$(cd "$DOSSIER" && pwd):/data" "$IMAGE" osrm-extract -p /opt/car.lua /data/zone-recycle.osm.pbf
docker run --rm -v "$(cd "$DOSSIER" && pwd):/data" "$IMAGE" osrm-partition /data/zone-recycle.osrm
docker run --rm -v "$(cd "$DOSSIER" && pwd):/data" "$IMAGE" osrm-customize /data/zone-recycle.osrm

echo "Terminé : $DOSSIER/zone-recycle.osrm. Mettre OSRM_FICHIER=zone-recycle dans .env puis : docker compose up -d osrm"
