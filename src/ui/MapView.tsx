// The map: a real MapLibre basemap centered on the Presidio with deck.gl layers
// for the park boundary, habitat patches, and live animal agents drawn on top.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { PolygonLayer, ScatterplotLayer } from "@deck.gl/layers";
import { useSim } from "../state/store";
import {
  HABITAT_COLORS,
  HABITAT_PATCHES,
  PRESIDIO_BOUNDARY,
  PRESIDIO_CENTER,
} from "../data/geo";
import { SPECIES, SPECIES_BY_ID } from "../data/species";
import { SpeciesIcon } from "./icons";
import { HABITAT_LABEL, ROLE_LABEL } from "./labels";
import { hexToRgb, speciesTrend } from "../lib/format";
import type { HabitatPatch } from "../sim/types";
import { AGENT_CAP, type Agent } from "../sim/agents";

type Picked =
  | { kind: "agent"; agent: Agent; x: number; y: number }
  | { kind: "habitat"; patch: HabitatPatch; x: number; y: number };

// Satellite basemap (Esri World Imagery) so the real Presidio — its forest
// canopy, the coastal dunes, Crissy Field, and the Bay — is visible under the
// simulation layers. A faint reference layer adds street/place labels, and a
// dark wash keeps the floating UI panels readable. No API key required.
const BASEMAP_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      attribution: "Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    },
    labels: {
      type: "raster",
      tiles: [
        "https://basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png",
      ],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors © CARTO",
    },
  },
  layers: [
    { id: "satellite", type: "raster", source: "satellite" },
    {
      id: "labels",
      type: "raster",
      source: "labels",
      paint: { "raster-opacity": 0.85 },
    },
  ],
};

export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  const agents = useSim((s) => s.agents);
  const showHabitats = useSim((s) => s.showHabitats);
  const showAgents = useSim((s) => s.showAgents);
  const selectedSpeciesId = useSim((s) => s.selectedSpeciesId);
  const selectSpecies = useSim((s) => s.selectSpecies);

  // Hover tooltip (transient) and click-pinned info card.
  const [hover, setHover] = useState<Picked | null>(null);
  const [pinned, setPinned] = useState<Picked | null>(null);

  // Initialize the map once.
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BASEMAP_STYLE,
      center: PRESIDIO_CENTER,
      zoom: 13.5,
      pitch: 0,
      bearing: 0,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "bottom-right");
    const overlay = new MapboxOverlay({ interleaved: true, layers: [] });
    map.addControl(overlay as unknown as maplibregl.IControl);
    mapRef.current = map;
    overlayRef.current = overlay;

    return () => {
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  // Update deck.gl layers when data/toggles change.
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const boundaryLayer = new PolygonLayer({
      id: "presidio-boundary",
      data: [{ polygon: PRESIDIO_BOUNDARY }],
      getPolygon: (d: { polygon: number[][] }) => d.polygon,
      stroked: true,
      filled: false,
      getLineColor: [255, 214, 90, 220],
      getLineWidth: 3,
      lineWidthUnits: "pixels",
      pickable: false,
    });

    const habitatLayer = new PolygonLayer<HabitatPatch>({
      id: "habitats",
      data: HABITAT_PATCHES,
      visible: showHabitats,
      getPolygon: (d: HabitatPatch) => d.polygon[0],
      stroked: true,
      filled: true,
      getFillColor: (d: HabitatPatch) => {
        const [r, g, b] = hexToRgb(HABITAT_COLORS[d.type]);
        return [r, g, b, 90];
      },
      getLineColor: (d: HabitatPatch) => {
        const [r, g, b] = hexToRgb(HABITAT_COLORS[d.type]);
        return [r, g, b, 200];
      },
      getLineWidth: 1.5,
      lineWidthUnits: "pixels",
      pickable: true,
    });

    const agentLayer = new ScatterplotLayer<Agent>({
      id: "agents",
      data: agents,
      visible: showAgents,
      getPosition: (d) => [d.lng, d.lat],
      getRadius: (d) =>
        selectedSpeciesId && d.speciesId === selectedSpeciesId ? 32 : 18,
      radiusUnits: "meters",
      radiusMinPixels: 2.5,
      radiusMaxPixels: 9,
      getFillColor: (d) => {
        const sp = SPECIES_BY_ID[d.speciesId];
        const [r, g, b] = hexToRgb(sp?.color ?? "#ffffff");
        const dim =
          selectedSpeciesId && d.speciesId !== selectedSpeciesId ? 70 : 235;
        return [r, g, b, dim];
      },
      getLineColor: [10, 12, 16, 200],
      lineWidthMinPixels: 0.5,
      stroked: true,
      pickable: true,
      updateTriggers: {
        getFillColor: [selectedSpeciesId],
        getRadius: [selectedSpeciesId],
      },
    });

    const toPicked = (info: {
      object?: unknown;
      x: number;
      y: number;
      layer?: { id: string } | null;
    }): Picked | null => {
      if (!info.object || !info.layer) return null;
      if (info.layer.id === "agents") {
        return { kind: "agent", agent: info.object as Agent, x: info.x, y: info.y };
      }
      if (info.layer.id === "habitats") {
        return { kind: "habitat", patch: info.object as HabitatPatch, x: info.x, y: info.y };
      }
      return null;
    };

    overlay.setProps({
      layers: [habitatLayer, boundaryLayer, agentLayer],
      getCursor: ({ isHovering }: { isHovering: boolean }) =>
        isHovering ? "pointer" : "grab",
      onHover: (info: Parameters<typeof toPicked>[0]) => setHover(toPicked(info)),
      onClick: (info: Parameters<typeof toPicked>[0]) => {
        const p = toPicked(info);
        setPinned(p);
        if (p?.kind === "agent") selectSpecies(p.agent.speciesId);
      },
    });
  }, [agents, showHabitats, showAgents, selectedSpeciesId, selectSpecies]);

  return (
    <div ref={containerRef} className="map-container">
      {hover && (!pinned || sameTarget(hover, pinned) === false) && (
        <MapTooltip picked={hover} />
      )}
      {pinned && <MapPopup picked={pinned} onClose={() => setPinned(null)} />}
    </div>
  );
}

function sameTarget(a: Picked, b: Picked): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "agent" && b.kind === "agent") return a.agent.id === b.agent.id;
  if (a.kind === "habitat" && b.kind === "habitat") return a.patch.id === b.patch.id;
  return false;
}

function MapTooltip({ picked }: { picked: Picked }) {
  const style: CSSProperties = { left: picked.x, top: picked.y };
  if (picked.kind === "agent") {
    const sp = SPECIES_BY_ID[picked.agent.speciesId];
    return (
      <div className="map-tooltip" style={style}>
        <SpeciesIcon icon={sp.icon} size={13} style={{ color: sp.color }} />
        <span>{sp.commonName}</span>
      </div>
    );
  }
  return (
    <div className="map-tooltip" style={style}>
      <span className="tt-swatch" style={{ background: HABITAT_COLORS[picked.patch.type] }} />
      <span>{HABITAT_LABEL[picked.patch.type]}</span>
    </div>
  );
}

function MapPopup({ picked, onClose }: { picked: Picked; onClose: () => void }) {
  const snapshot = useSim((s) => s.snapshot);
  const selectSpecies = useSim((s) => s.selectSpecies);
  const style: CSSProperties = { left: picked.x, top: picked.y };

  if (picked.kind === "agent") {
    const sp = SPECIES_BY_ID[picked.agent.speciesId];
    const st = snapshot.species[sp.id];
    const N = Math.round(st?.N ?? 0);
    const dN = st?.dNdt ?? 0;
    const { cls: trendCls } = speciesTrend(dN, N);
    const trend = trendCls === "up" ? "growing" : trendCls === "down" ? "declining" : "stable";
    return (
      <div className="map-popup" style={style}>
        <button className="popup-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <div className="popup-head" style={{ ["--sp" as string]: sp.color }}>
          <span className="popup-glyph" style={{ color: sp.color }}>
            <SpeciesIcon icon={sp.icon} size={18} />
          </span>
          <div>
            <div className="popup-title">{sp.commonName}</div>
            <div className="popup-sci">{sp.scientificName}</div>
          </div>
        </div>
        <div className="popup-badges">
          <span className="badge">{ROLE_LABEL[sp.role]}</span>
          <span className={`badge ${trend}`}>{trend}</span>
        </div>
        <p className="popup-line">
          One of <strong>{N.toLocaleString()}</strong> {sp.commonName.toLowerCase()} in the
          Presidio right now.
          {N > AGENT_CAP && (
            <span className="popup-scale">
              {" "}
              Each dot represents ~{Math.max(1, Math.round(N / AGENT_CAP))} individuals.
            </span>
          )}
        </p>
        <p className="popup-note">{sp.notes}</p>
        <button className="popup-action" onClick={() => selectSpecies(sp.id)}>
          Open the math in the inspector →
        </button>
      </div>
    );
  }

  const patch = picked.patch;
  const users = SPECIES.filter((s) => (s.habitatPreference[patch.type] ?? 0) >= 0.5)
    .sort((a, b) => (b.habitatPreference[patch.type] ?? 0) - (a.habitatPreference[patch.type] ?? 0))
    .slice(0, 6);
  return (
    <div className="map-popup" style={style}>
      <button className="popup-close" onClick={onClose} aria-label="Close">
        ×
      </button>
      <div className="popup-head">
        <span
          className="popup-glyph habitat"
          style={{ background: HABITAT_COLORS[patch.type] }}
        />
        <div>
          <div className="popup-title">{patch.label}</div>
          <div className="popup-sci">
            {HABITAT_LABEL[patch.type]} · {patch.areaHa} ha
          </div>
        </div>
      </div>
      {users.length > 0 && (
        <>
          <div className="popup-subhead">Habitat for</div>
          <div className="popup-users">
            {users.map((s) => (
              <button
                key={s.id}
                className="popup-user"
                onClick={() => selectSpecies(s.id)}
                title={`Inspect ${s.commonName}`}
              >
                <SpeciesIcon icon={s.icon} size={13} style={{ color: s.color }} />
                {s.commonName}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
