// Top control bar: clock + season readout, play/pause/step/reset, speed,
// the human-traffic "what-if" slider, and layer toggles.

import { useState } from "react";
import { useSim } from "../state/store";
import { PlayIcon, PauseIcon, StepIcon, ResetIcon, SeasonIcon, LinkIcon, TourIcon } from "./icons";
import { LabeledSlider, LabeledCheckbox } from "./controls";
import { formatSimDate } from "../lib/format";
import { buildPermalink } from "../lib/urlState";

/** Copy a permalink to the current scenario, selection, and simulation moment. */
function CopyLinkButton() {
  const [copied, setCopied] = useState(false);
  const onClick = () => {
    const { activeScenario, compare, selectedSpeciesId, engine } = useSim.getState();
    const url = buildPermalink({
      scenarioId: activeScenario ? activeScenario.id : null,
      compare,
      patch: activeScenario ? activeScenario.patch : undefined,
      selectedSpeciesId,
      day: engine.day,
    });
    const done = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(done);
    } else {
      done();
    }
  };
  return (
    <button className="btn" onClick={onClick} title="Copy a shareable link to this exact moment">
      <LinkIcon size={13} /> {copied ? "Copied" : "Link"}
    </button>
  );
}

/** Launch the guided trophic-cascade tour. */
function TourButton() {
  const startTour = useSim((s) => s.startTour);
  return (
    <button className="btn tour-launch" onClick={() => startTour("cascade")} title="Take the guided tour">
      <TourIcon size={13} /> Tour
    </button>
  );
}

export function ControlPanel() {
  const running = useSim((s) => s.running);
  const toggle = useSim((s) => s.toggle);
  const reset = useSim((s) => s.reset);
  const stepDays = useSim((s) => s.stepDays);
  const daysPerSecond = useSim((s) => s.daysPerSecond);
  const setSpeed = useSim((s) => s.setSpeed);
  const snapshot = useSim((s) => s.snapshot);
  const humanIntensity = useSim((s) => s.humanIntensity);
  const setHumanIntensity = useSim((s) => s.setHumanIntensity);
  const showHabitats = useSim((s) => s.showHabitats);
  const setShowHabitats = useSim((s) => s.setShowHabitats);
  const showAgents = useSim((s) => s.showAgents);
  const setShowAgents = useSim((s) => s.setShowAgents);

  return (
    <div className="control-bar">
      <div className="brand">
        <div className="brand-title">Presidio Living Lab</div>
        <div className="brand-sub">Ecological simulation · San Francisco</div>
      </div>

      <div className="clock">
        <span className={`clock-season season-${snapshot.season}`}>
          <SeasonIcon season={snapshot.season} size={22} />
        </span>
        <div>
          <div className="clock-date">{formatSimDate(snapshot.day)}</div>
          <div className="clock-season-name">{snapshot.season}</div>
        </div>
      </div>

      <div className="transport">
        <button className="btn primary" onClick={toggle}>
          {running ? <PauseIcon /> : <PlayIcon />}
          {running ? "Pause" : "Play"}
        </button>
        <button className="btn" onClick={() => stepDays(7)} title="Step one week">
          <StepIcon size={13} /> 1 wk
        </button>
        <button className="btn" onClick={() => stepDays(30)} title="Step one month">
          <StepIcon size={13} /> 1 mo
        </button>
        <button className="btn ghost" onClick={reset} title="Reset to year 1">
          <ResetIcon size={14} />
        </button>
        <CopyLinkButton />
        <TourButton />
      </div>

      <LabeledSlider
        label={`Speed · ${daysPerSecond} days/s`}
        value={daysPerSecond}
        min={1}
        max={60}
        step={1}
        onChange={setSpeed}
      />

      <LabeledSlider
        label={`Human traffic · ${Math.round(humanIntensity * 100)}%`}
        value={humanIntensity}
        min={0}
        max={3}
        step={0.05}
        onChange={setHumanIntensity}
        suffix={
          <span className="pressure-pip">
            now {Math.round(snapshot.humanPressure * 100)}%
          </span>
        }
      />

      <div className="toggles">
        <LabeledCheckbox label="Habitats" checked={showHabitats} onChange={setShowHabitats} />
        <LabeledCheckbox label="Animals" checked={showAgents} onChange={setShowAgents} />
      </div>
    </div>
  );
}
