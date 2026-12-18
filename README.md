# Presidio Living Lab

A research-grade, browser-based ecological simulation of the **Presidio of San
Francisco** (~607 ha / 1,500 acres). It renders the real park over a satellite
basemap, runs a coupled population-dynamics model of its food web, animates
individual animals sampled from those populations, and lets you open up the math
behind every interaction — then change the ecology and watch the consequences.

![Presidio Living Lab](docs/screenshot.png)

## What it does

- **Real geography.** Satellite imagery (Esri World Imagery) centered on the
  Presidio, with the **actual park boundary and ~90 habitat patches sourced from
  OpenStreetMap** (forest, coastal dune & scrub, grassland, marsh, open water,
  the National Cemetery, coastal heath), clipped to the park and rendered exactly
  where they sit on the ground.
- **A hybrid, patch-structured simulation.** A continuous population model
  (coupled ODEs solved *per habitat zone*) owns the numbers; individual **agents**
  are sampled from those per-zone populations so the map stays alive without
  simulating millions of animals. Predators only eat prey they co-occur with, so
  populations couple through space, and a dispersal term moves animals between
  habitats.
- **Migration.** Migratory shorebirds and waterfowl (Western sandpiper, willet,
  bufflehead) are **open populations**: they flood the Crissy Marsh in winter and
  leave for their breeding grounds in spring via an immigration/emigration term.
- **Seasons.** A Mediterranean-climate year drives plant productivity, breeding
  pulses, and seasonally varying carrying capacity.
- **Human traffic.** The Presidio receives 9.5M+ visits/year; a disturbance
  field (seasonal × weekly × daily) depresses sensitive species, and you can
  scale overall traffic from 0–300%.
- **The math, exposed.** Select any species to see its `dN/dt` broken into the
  exact terms — seasonal growth, each predation link, competition, human
  disturbance — with the current numbers substituted into each formula.
- **Validated against real data.** Every species is checked against real
  occurrence records pulled from **iNaturalist and GBIF** for the park's exact
  bounding box. The inspector overlays the model's predicted seasonal curve on
  the effort-corrected observation curves and reports an honest fidelity verdict
  — migrants on seasonal timing, residents on year-round presence — flagging
  sparse data and observer-effort bias where they exist.
- **A guided tour.** A one-click narrated walk-through drives the trophic
  cascade end to end (remove the coyote → fast-forward three years → watch the
  mesopredators rebound → read the math → see the real-data match).
- **Shareable permalinks.** Any scenario, parameter override, selected species,
  and even the exact simulation moment encodes into the URL; "Copy link"
  reproduces precisely what you're looking at.
- **What-if controls.** Rewrite any species' carrying capacity or reproductive
  rate live. Halve the coyote and watch the mesopredators rebound — a trophic
  cascade in real time.
- **An interactive map.** Hover any animal or habitat patch for a tooltip; click
  to pin an info card — an animal shows its role, live population, trend, and a
  jump into the inspector; a habitat shows its type, area, and the species that
  use it (each clickable).

## The model

The state is a matrix **N[i][z]** — species *i* in habitat zone *z*. Each zone's
carrying capacity for a species is its total *K* split by (habitat preference ×
real zone area). For every cell:

```
dN_iz/dt =  r_i(t)·N_iz·(1 − N_iz/K_iz(t))          seasonal logistic growth
          − Σ_k [a·V/(1+a·h·V)]·P_k                 within-zone predation (Holling II)
          + Σ_j e·kills·(1 − N_iz/K_iz)             predation gains, capped by territory
          − Σ_j (r·α·N_iz·N_jz)/K_iz                within-zone competition
          − 0.5·sens_i·H(t)·w_z·N_iz                human disturbance (per-zone weight w_z)
          + rate·(share_iz·target − N_iz)           dispersal / migration exchange
```

The last term relaxes each species toward its preference×area distribution
(**dispersal**, conservative); for migratory species the target total is a
seasonal park-wide presence instead, so the term becomes open
**immigration/emigration**. `w_z` makes human pressure spatial — the developed
Main Post and Crissy lawns weigh ~1.0, the protected marsh and remote bluffs far
less.

- **Integrator:** classic Runge–Kutta (RK4), sub-stepped for stability
  (`src/sim/ode.ts`).
- **Functional response:** Holling type II, so predators saturate at high prey
  density (`src/sim/model.ts`).
- **Predator cap:** assimilation into new predators is throttled by the
  predator's remaining density headroom `(1 − N/K)` — territory limits predator
  numbers regardless of food, while prey abundance still decides whether they
  reach that cap. This keeps *K* a true ceiling and is the mechanism behind the
  cascade.

A headless 12-year stability check lives in `scripts/sanity.ts`
(`npx tsx scripts/sanity.ts`); at equilibrium coyotes settle near 9 (≈2 breeding
pairs), gray foxes are suppressed, and no population exceeds its carrying
capacity.

## Data provenance

Parameters fall into two honestly-labeled classes, both carried with a citation
that the inspector surfaces:

1. **Presence / abundance / carrying capacity** — anchored to the Presidio's real
   area and to NPS, Presidio Trust, and California Academy of Sciences accounts
   of which species live here and how common they are.
2. **Vital rates** (growth, attack/handling, efficiency, competition) — drawn
   from the general ecological literature for each taxon and scaled to the
   Presidio. These are literature estimates, not site-specific measurements, and
   are flagged as such.

See `src/data/species.ts` for the full roster (17 species across producers →
apex predator, including the migratory shorebird/waterfowl guild), interactions,
and competition links with their sources. Geometry
is generated from OpenStreetMap by `scripts/build-geo.mjs` into
`src/data/geo.generated.ts` (© OpenStreetMap contributors, ODbL).

## Data and licenses

- Esri World Imagery is loaded live from Esri and is not redistributed.
- Geometry is derived from OpenStreetMap data, © OpenStreetMap contributors, under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
- Map labels come from CARTO.
- Observation counts aggregate iNaturalist and GBIF records (mixed CC-BY and CC0).

## Validation against real observations

The simulation is checked against real species-occurrence data, not just
asserted to be plausible. `scripts/build-observations.ts` fetches the
month-of-year distribution of observations inside the Presidio bounding box from
two independent public sources — **iNaturalist** and **GBIF** — for every
species, plus an all-taxa **background-effort** curve from each. The result is
committed to `src/data/observations.generated.ts`, so the app has no runtime API
dependency (regenerate with `npm run build-observations`).

The honest part is the method (`src/lib/validation.ts`):

- Raw observation counts conflate abundance, detectability, and **observer
  effort**. We divide each month's count by the background-effort curve to
  recover the seasonal-abundance signal — then compare *shape*, not absolute
  numbers (the model outputs individuals; observations are sightings).
- Validation runs the model at its **default** parameters, independent of any
  what-if edits, over a burn-in to the seasonal limit cycle — it tests the model
  as designed.
- **Migrants** (a real seasonal cycle) are scored on peak-timing correlation;
  **residents** (a near-flat model) are scored on year-round presence, which is
  their actual biological claim. Sparse samples and effort-driven timing are
  flagged explicitly rather than hidden.

Representative results: the bufflehead (winter-only migrant) matches at ~96%;
the coyote is confirmed as a year-round resident recorded in all 12 months; the
western sandpiper surfaces a genuine, honestly-shown mismatch (its migration is
modeled as a single cosine pulse). © iNaturalist contributors; © GBIF.org and
its data publishers.

## Shareable permalinks &amp; guided tour

State lives in the URL hash (`src/lib/urlState.ts`): scenario or custom
overrides (`k`/`r`/`n`/`h`), the selected species (`sel`), the compare overlay
(`c`), and the simulation moment in model days (`t`, fast-forwarded on load).
Example: `#s=remove-coyote&sel=grayfox&t=1095` opens the coyote-removal scenario
with gray fox selected, three years in. The **Tour** button launches a scripted
trophic-cascade walk-through (`src/data/tours.ts`) that drives the same engine.

## Tech stack

- **React + TypeScript + Vite**
- **MapLibre GL** (satellite basemap) + **deck.gl** (boundary, habitat, and
  agent layers)
- **Zustand** for state
- No backend — a fully static site, trivially deployable to any static host
  (`npm run build` → `dist/`).

## Running

```bash
npm install
npm run dev                  # http://localhost:5173
npm run build                # production build to dist/
npm run typecheck
npm run sanity               # 12-year model stability check
npm run build-observations   # refresh iNaturalist/GBIF validation data
```

## Roadmap

- **Done:** validate seasonal phenology against real iNaturalist/GBIF records
  with an honest, effort-corrected fidelity metric (see above).
- Close the loop from validation to **calibration** — tune the loosest
  literature vital rates to minimize seasonal-presence error against the
  observation data, and surface the before/after.
- Swap remaining literature vital rates for site-specific values (eBird,
  Presidio Trust monitoring) as they are sourced.
- Upgrade OSM habitat patches to Presidio Trust vegetation / management-unit GIS
  for survey-grade habitat boundaries.
- Reintroduction scenarios (western pond turtle, chorus frog, quail).
- Refine human disturbance from per-zone weights to true trail-proximity fields.
