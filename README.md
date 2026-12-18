# Presidio Living Lab

Browser simulation of the food web of the Presidio of San Francisco.

![Presidio Living Lab](docs/screenshot.png)

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Test

```bash
npm run typecheck
npm run sanity
```

## Model

Per-habitat-zone population ODEs (RK4), with Holling type II predation, competition, human disturbance and dispersal. Equations are in `src/sim/model.ts`.

## Data

- Species parameters and sources: `src/data/species.ts`.
- Geometry from OpenStreetMap via `npm run build-geo`.
- Observation counts from iNaturalist and GBIF via `npm run build-observations`.

## Licenses

- Code: see `LICENSE`.
- Esri World Imagery is loaded live from Esri and is not redistributed.
- Geometry is derived from OpenStreetMap data, © OpenStreetMap contributors, under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
- Observation counts aggregate iNaturalist and GBIF records (mixed CC-BY and CC0). © iNaturalist contributors; © GBIF.org and its data publishers.
