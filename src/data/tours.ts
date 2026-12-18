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
  name: "Tour",
  steps: [
    {
      title: "Start",
      body: "17 species",
      highlight: ".rail.left",
      action: { clearScenario: true, selectSpecies: "coyote", fastForwardTo: 730 },
    },
    {
      title: "Coyote",
      body: "Apex predator",
      highlight: ".rail.right",
      action: { selectSpecies: "coyote", setView: "map" },
    },
    {
      title: "Food web",
      body: "Energy flows up",
      highlight: ".fw-stage",
      action: { setView: "foodweb", selectSpecies: "coyote", setSpeed: 30, play: true },
    },
    {
      title: "Remove coyotes",
      body: "Dashed line is baseline",
      highlight: ".pop-chart-expand",
      action: { setView: "map", applyScenario: "remove-coyote", setCompare: true, selectSpecies: "grayfox", setSpeed: 40, play: true },
    },
    {
      title: "Year 3",
      body: "Gray fox and raccoon surge",
      highlight: ".rail.right",
      action: { fastForwardTo: 1095, selectSpecies: "grayfox" },
    },
    {
      title: "Math",
      body: "Every term is shown",
      highlight: ".rail.right",
      action: { selectSpecies: "grayfox" },
    },
    {
      title: "Real data",
      body: "Bufflehead matches",
      highlight: ".rail.right",
      action: { selectSpecies: "bufflehead" },
    },
    {
      title: "Explore",
      body: "Try the sliders",
      highlight: ".transport",
      action: { selectSpecies: "coyote" },
    },
  ],
};

export const TOURS: Record<string, Tour> = {
  [CASCADE_TOUR.id]: CASCADE_TOUR,
};
