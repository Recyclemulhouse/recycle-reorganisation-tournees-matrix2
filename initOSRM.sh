#!/bin/bash

# 1. Télécharger les données Alsace
mkdir -p ./osrm-data
curl -L https://download.geofabrik.de/europe/france/alsace-latest.osm.pbf -o ./osrm-data/alsace-latest.osm.pbf
curl -L https://download.geofabrik.de/europe/france/moselle-latest.osm.pbf -o ./osrm-data/moselle-latest.osm.pbf
curl -L https://download.geofabrik.de/europe/france/montbeliard-latest.osm.pbf -o ./osrm-data/montbeliard-latest.osm.pbf

# 2. Preprocessing (les 3 étapes)
docker run -t -v ./osrm-data:/data osrm/osrm-backend osrm-extract -p /opt/car.lua /data/alsace-latest.osm.pbf
docker run -t -v ./osrm-data:/data osrm/osrm-backend osrm-partition /data/alsace-latest.osrm
docker run -t -v ./osrm-data:/data osrm/osrm-backend osrm-customize /data/alsace-latest.osrm

# 3. Lancer OSRM - mais on le fait par docker compose 
#docker run -p 5000:5000 -v ./osrm-data:/data osrm/osrm-backend osrm-routed --algorithm mld /data/alsace-latest.osrm
