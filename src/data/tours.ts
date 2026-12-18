// Guided tours — scripted sequences that drive the simulation to tell a story.
// A tour is declarative data: each step carries narration plus an optional
// action dispatched through the existing store setters. Adding a tour is a
// single array entry; no engine or UI changes required.
//
// The flagship tour walks the Presidio trophic cascade and ends on the
// real-data validation, tying the model, the math, and its credibility into
// one ~90-second narrative.

export interface TourAction {
  /** Reset to neutral parameters (fresh engine, no overrides). */
  clearScenario?: boolean;
  /** Apply a preset scenario by id (see data/scenarios.ts). */
  applyScenario?: string;
  /** Toggle the dashed baseline overlay. */
  setCompare?: boolean;
  /** Select a species in the inspector. */
  selectSpecies?: string;
  /** Reset and fast-forward both engines to this absolute model day. */
  fastForwardTo?: number;
  /** Playback speed (model days / real second). */
  setSpeed?: number;
  /** Switch the center column between the map and the food web overlay. */
  setView?: "map" | "foodweb";
  /** Leave the clock running (true) or paused (false/undefined) on this step. */
  play?: boolean;
}

export interface TourStep {
  title: string;
  body: string;
  /** CSS selector of an element to spotlight, if any. */
  highlight?: string;
  action?: TourAction;
}

export interface Tour {
  id: string;
  name: string;
  steps: TourStep[];
}

export const CASCADE_TOUR: Tour = {
  id: "cascade",
  name: "The trophic cascade",
  steps: [
    {
      title: "Welcome to the Living Lab",
      body: "Seventeen species over the real Presidio, driven by a coupled population model you can inspect and rewrite. Let's run one experiment — the trophic cascade — end to end.",
      highlight: ".rail.left",
      action: { clearScenario: true, selectSpecies: "coyote", fastForwardTo: 730 },
    },
    {
      title: "Meet the apex predator",
      body: "Coyotes returned to the Presidio around 2002. As the apex predator they suppress mesopredators — gray fox, raccoon, skunk — and keep rodent numbers in check. Here the population sits near its territory-limited ceiling.",
      highlight: ".rail.right",
      action: { selectSpecies: "coyote", setView: "map" },
    },
    {
      title: "Follow the energy",
      body: "Open the food web to see the whole system at once. Energy bubbles up from the vegetation through rodents, rabbits and birds, into the mesopredators, and finally to the coyote at the top. Each link's thickness is its live predation flux — the brighter and busier the stream, the more energy flowing right now.",
      highlight: ".fw-stage",
      action: { setView: "foodweb", selectSpecies: "coyote", setSpeed: 30, play: true },
    },
    {
      title: "Now remove them",
      body: "Back to the map. Set the coyote's carrying capacity to zero and watch live. The dashed line is the baseline with coyotes present; the solid line is this coyote-free world diverging from it in real time.",
      highlight: ".pop-chart-expand",
      action: { setView: "map", applyScenario: "remove-coyote", setCompare: true, selectSpecies: "grayfox", setSpeed: 40, play: true },
    },
    {
      title: "Three years later",
      body: "Mesopredator release: with the apex gone, gray fox and raccoon surge well above their baseline. The model reproduces the textbook cascade — and the documented 2002–2010 Presidio succession in reverse.",
      highlight: ".rail.right",
      action: { fastForwardTo: 1095, selectSpecies: "grayfox" },
    },
    {
      title: "It's not a black box",
      body: "Every number traces to an explicit term in dN/dt — seasonal growth, each predation link, competition, human disturbance — with this timestep's values substituted in. Open \"The math right now\" to read it.",
      highlight: ".rail.right",
      action: { selectSpecies: "grayfox" },
    },
    {
      title: "And it matches reality",
      body: "Beyond the cascade, every species is checked against real iNaturalist & GBIF records. The bufflehead — a winter-only migrant — shows a strong match: the model floods the marsh in winter and empties it in summer, exactly as the data do.",
      highlight: ".rail.right",
      action: { selectSpecies: "bufflehead" },
    },
    {
      title: "Your turn",
      body: "Drag any slider, try a scenario, scrub the chart, or grab a permalink to share this exact moment. Exit the tour and explore — the whole park is live.",
      highlight: ".transport",
      action: { selectSpecies: "coyote" },
    },
  ],
};

export const TOURS: Record<string, Tour> = {
  [CASCADE_TOUR.id]: CASCADE_TOUR,
};
