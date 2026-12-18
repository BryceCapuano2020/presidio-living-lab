// Guided-tour overlay: a soft vignette, a glowing ring around the element the
// current step is talking about, and a narrative card with Back / Next / Exit.
// Steps drive the simulation through the store (see data/tours.ts).

import { useEffect, useState } from "react";
import { useSim } from "../state/store";
import { TOURS } from "../data/tours";
import { CloseIcon, TourIcon } from "./icons";

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function measure(selector: string | undefined): Rect | null {
  if (!selector) return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export function TourOverlay() {
  const tourActive = useSim((s) => s.tourActive);
  const tourId = useSim((s) => s.tourId);
  const tourStep = useSim((s) => s.tourStep);
  const nextStep = useSim((s) => s.nextStep);
  const prevStep = useSim((s) => s.prevStep);
  const endTour = useSim((s) => s.endTour);

  const tour = tourId ? TOURS[tourId] : null;
  const step = tour ? tour.steps[tourStep] : null;
  const [rect, setRect] = useState<Rect | null>(null);

  // Re-measure the spotlight target after the step's action settles the DOM,
  // and on resize. Poll briefly so layout/animation changes are caught.
  useEffect(() => {
    if (!tourActive || !step) return;
    let raf = 0;
    const update = () => setRect(measure(step.highlight));
    const timers = [80, 220, 420].map((ms) => window.setTimeout(update, ms));
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    window.addEventListener("resize", onResize);
    update();
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [tourActive, tourStep, step]);

  // Keyboard: ← / → to navigate, Esc to exit.
  useEffect(() => {
    if (!tourActive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") nextStep();
      else if (e.key === "ArrowLeft") prevStep();
      else if (e.key === "Escape") endTour();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tourActive, nextStep, prevStep, endTour]);

  if (!tourActive || !tour || !step) return null;

  const isLast = tourStep === tour.steps.length - 1;
  const pad = 8;

  return (
    <div className="tour-layer">
      <div className="tour-vignette" />
      {rect && (
        <div
          className="tour-ring"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
          }}
        />
      )}

      <div className="tour-card" role="dialog" aria-label="Guided tour">
        <button className="tour-close" onClick={endTour} aria-label="Exit tour" title="Exit tour (Esc)">
          <CloseIcon size={15} />
        </button>

        <div className="tour-eyebrow">
          <TourIcon size={13} /> {tour.name}
        </div>
        <h3 className="tour-title">{step.title}</h3>
        <p className="tour-body">{step.body}</p>

        <div className="tour-foot">
          <div className="tour-progress">
            {tour.steps.map((_, i) => (
              <span key={i} className={`tour-dot${i === tourStep ? " active" : ""}`} />
            ))}
          </div>
          <div className="tour-nav">
            {tourStep > 0 && (
              <button className="btn ghost" onClick={prevStep}>
                Back
              </button>
            )}
            <button className="btn primary" onClick={isLast ? endTour : nextStep}>
              {isLast ? "Explore" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
