"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup, GeoJSON as LeafletGeoJSON } from "leaflet";
import type { AisVessel, CeruleanSlick, GfwSarDetection, SarScene } from "@/lib/maritime/real-data";
import type { SarDetection } from "@/types/maritime";

type DetectionMapProps = {
  sarScenes: SarScene[];
  sarDetections: GfwSarDetection[];
  ceruleanSlicks: CeruleanSlick[];
  aisVessels: AisVessel[];
  referenceCases: SarDetection[];
  layers: { swaths: boolean; cerulean: boolean; gfw: boolean; ais: boolean; reference: boolean };
  onToggle: (layer: "swaths" | "cerulean" | "gfw" | "ais" | "reference") => void;
};

const safe = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]!);
export function DetectionMap({ sarScenes, sarDetections, ceruleanSlicks, aisVessels, referenceCases, layers, onToggle }: DetectionMapProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const sceneLayerRef = useRef<LayerGroup | null>(null);
  const detectionLayerRef = useRef<LayerGroup | null>(null);
  const slickLayerRef = useRef<LayerGroup | null>(null);
  const aisLayerRef = useRef<LayerGroup | null>(null);
  const referenceLayerRef = useRef<LayerGroup | null>(null);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let map: LeafletMap | null = null;
    let boundaryLayer: LeafletGeoJSON | null = null;

    void import("leaflet").then(async (L) => {
      if (disposed || !hostRef.current) return;
      map = L.map(host, { center: [12, 80], zoom: 4, minZoom: 3, maxZoom: 12, scrollWheelZoom: false, preferCanvas: true, zoomControl: false });
      mapRef.current = map;
      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.control.scale({ position: "bottomleft", metric: true, imperial: false, maxWidth: 120 }).addTo(map);
      const attribution = '&copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, and the GIS user community';
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19,
        attribution,
      }).addTo(map);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution, pane: "overlayPane" }).addTo(map);

      try {
        const response = await fetch("/data/india-eez.geojson");
        if (!response.ok) throw new Error("India EEZ geometry could not be loaded.");
        const eez = await response.json();
        if (disposed || !map) return;
        boundaryLayer = L.geoJSON(eez, {
          style: { color: "#91eee5", weight: 1.7, opacity: 0.94, fillColor: "#3bd4c7", fillOpacity: 0.1, dashArray: "5 5" },
          onEachFeature: (feature, layer) => layer.bindTooltip(feature.properties?.geoname ?? "Indian Exclusive Economic Zone", { sticky: true }),
        }).addTo(map);
        const bounds = boundaryLayer.getBounds();
        if (bounds.isValid()) map.fitBounds(bounds, { padding: [26, 26], maxZoom: 4 });
      } catch {
        if (!disposed) setMapError(true);
      }
    }).catch(() => { if (!disposed) setMapError(true); });

    return () => {
      disposed = true;
      map?.remove();
      boundaryLayer?.clearLayers();
      mapRef.current = null;
      sceneLayerRef.current = null;
      detectionLayerRef.current = null;
      slickLayerRef.current = null; aisLayerRef.current = null;
      referenceLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    void import("leaflet").then((L) => {
      sceneLayerRef.current?.clearLayers();
      const layer = L.layerGroup();
      if (layers.swaths) {
        for (const scene of sarScenes) {
          L.geoJSON(scene.geometry as never, {
            style: { color: "#68ddea", weight: 1.15, opacity: 0.88, fillColor: "#32c6d5", fillOpacity: 0.1 },
            onEachFeature: (_feature, featureLayer) => featureLayer.bindPopup(`<strong>${safe(scene.platform ?? "Sentinel-1")}</strong><br>${new Date(scene.datetime).toISOString().replace("T", " ").slice(0, 16)} UTC<br>${safe(scene.polarizations.join(" / ") || scene.collection)}`),
          }).addTo(layer);
        }
      }
      layer.addTo(map);
      sceneLayerRef.current = layer;
    });
  }, [sarScenes, layers.swaths]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    void import("leaflet").then((L) => {
      detectionLayerRef.current?.clearLayers();
      const layer = L.layerGroup();
      for (const detection of layers.gfw ? sarDetections : []) {
        L.circleMarker([detection.lat, detection.lng], { radius: 5, color: "#ffe2a2", weight: 1.5, fillColor: "#f2a83b", fillOpacity: 0.8 })
          .bindPopup(`<strong>GFW SAR vessel detection</strong><br>${safe(detection.timestampUtc)}<br>${detection.detections} detection${detection.detections === 1 ? "" : "s"}`)
          .addTo(layer);
      }
      layer.addTo(map);
      detectionLayerRef.current = layer;
    });
  }, [sarDetections, layers.gfw]);

  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    void import("leaflet").then((L) => {
      slickLayerRef.current?.clearLayers(); const layer = L.layerGroup();
      if (layers.cerulean) for (const slick of ceruleanSlicks) {
        L.geoJSON(slick.geometry as never, { style: { color: "#edb45d", weight: 1.5, opacity: 0.95, fillColor: "#d18b36", fillOpacity: 0.24 } })
          .bindPopup(`<strong>SkyTruth Cerulean slick</strong><br>Area: ${slick.areaKm2 == null ? "—" : `${slick.areaKm2.toFixed(2)} km²`}<br>Confidence: ${slick.confidence == null ? "—" : `${Math.round(slick.confidence * (slick.confidence <= 1 ? 100 : 1))}%`}<br>Scene: ${safe(slick.sceneId ?? "—")}<br>Observed: ${safe(slick.timestampUtc ?? "time not reported")}<br><small>Source: SkyTruth Cerulean</small>`).addTo(layer);
      }
      layer.addTo(map); slickLayerRef.current = layer;
    });
  }, [ceruleanSlicks, layers.cerulean]);

  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    void import("leaflet").then((L) => {
      aisLayerRef.current?.clearLayers(); const layer = L.layerGroup();
      if (layers.ais) for (const vessel of aisVessels) L.circleMarker([vessel.lat, vessel.lng], { radius: 4.5, color: "#a4d5a0", weight: 1.5, fillColor: "#7eaf78", fillOpacity: 0.82 }).bindPopup(`<strong>${safe(vessel.vesselName)}</strong><br>MMSI ${safe(vessel.mmsi)}<br>${vessel.speedKnots ?? "—"} kn · ${safe(vessel.timestampUtc)}<br><small>Source: AISStream.io</small>`).addTo(layer);
      layer.addTo(map); aisLayerRef.current = layer;
    });
  }, [aisVessels, layers.ais]);

  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    void import("leaflet").then((L) => {
      referenceLayerRef.current?.clearLayers(); const layer = L.layerGroup();
      if (layers.reference) for (const item of referenceCases) L.circleMarker([item.lat, item.lng], { radius: 5, color: "#b9a8d4", weight: 1.5, fillColor: "#8e78b5", fillOpacity: .75 }).bindPopup(`<strong>REFERENCE TRAINING CASE</strong><br>${safe(item.sarId)} · ${safe(item.region)}<br>${safe(item.timestampUtc)}<br><small>Authored exercise data · not a live observation</small>`).addTo(layer);
      layer.addTo(map); referenceLayerRef.current = layer;
    });
  }, [referenceCases, layers.reference]);

  return <div className="map-card">
    <div className="map-header">
      <div className="map-title-group"><span className="map-title-icon"><span className="radar-pulse" /></span><div><span className="section-kicker">INDIAN MARITIME CHART</span><h2>India Exclusive Economic Zone</h2></div></div>
      <div className="map-header-meta">{([ ["swaths", "Sentinel-1 Swaths"], ["cerulean", "Cerulean Slicks"], ["gfw", "GFW SAR Cells"], ["ais", "AISStream Vessels"], ["reference", "Reference Cases"] ] as const).map(([key, label]) => <button key={key} type="button" className={`map-expand ${layers[key] ? "active" : ""}`} aria-pressed={layers[key]} onClick={() => onToggle(key)}>{label}</button>)}</div>
    </div>
    <div className="map-canvas-wrap geographic-map-wrap">
      <div ref={hostRef} className="leaflet-map" role="application" aria-label="Interactive map of India's Exclusive Economic Zone with Sentinel-1 scene footprints" />
      {mapError && <div className="map-load-error" role="status">Map data could not be loaded. Check your connection and refresh.</div>}
      <div className="map-coord-card"><span>MARITIME REGION</span><strong>ARABIAN SEA <b>·</b> BAY OF BENGAL</strong><small>India EEZ · Marine Regions boundary</small></div>
      <div className="map-weather"><span className="weather-icon">≈</span><div><strong>MARINE CONDITIONS</strong><small>{sarScenes[0]?.weather ? `${sarScenes[0].weather.cloudCoverPct ?? "—"}% CLOUD · ${sarScenes[0].weather.waveHeightM ?? "—"} m WAVES` : "CURRENT MODEL DATA UNAVAILABLE"}</small></div></div>
      <div className="map-telemetry-dock">
        <div className="dock-sensor"><span className="dock-sensor-icon">◈</span><div><small>LATEST ACQUISITION</small><strong>{sarScenes[0]?.platform?.toUpperCase() ?? "SENTINEL-1"}</strong></div><span className="dock-orbit">{sarScenes[0]?.orbitState?.toUpperCase() ?? "ORBIT"}<br/>PASS</span></div>
        <div className="dock-gates"><span><small>SCENES</small><b>{sarScenes.length.toString().padStart(2,"0")}</b></span><span><small>GFW SAR CELLS</small><b>{sarDetections.length.toString().padStart(2,"0")}</b></span><span><small>WAVE HEIGHT</small><b>{sarScenes[0]?.weather?.waveHeightM ?? "—"} M</b></span><span><small>WIND FORCE</small><b>{sarScenes[0]?.weather?.beaufortWindForce ?? "—"} BFT</b></span></div>
        <div className="dock-footer"><i/> SENTINEL-1 SCENE FOOTPRINTS <span>{layers.swaths ? "VISIBLE" : "HIDDEN"}</span></div>
      </div>
    </div>
    <div className="map-legend"><span><i className="legend-dot matched" /> Sentinel-1 image footprint</span><span><i className="legend-dot ghost" /> GFW SAR detection cell</span><span><i className="legend-dot" style={{ background: "#d18b36" }} /> Cerulean slick polygon</span><small>EEZ SOURCE: <a href="https://www.marineregions.org/eezdetails.php?mrgid=8480" target="_blank" rel="noreferrer">VLIZ MARINE REGIONS v12</a></small></div>
  </div>;
}
