import React from "react";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { Scene01Hook } from "./scenes/Scene01Hook";
import { Scene02ProblemAndFlow } from "./scenes/Scene02ProblemAndFlow";
import { Scene03LiveTreasury } from "./scenes/Scene03LiveTreasury";
import { Scene04LiveContractor } from "./scenes/Scene04LiveContractor";
import { Scene05LiveVerifier } from "./scenes/Scene05LiveVerifier";
import { Scene06BusinessAndClose } from "./scenes/Scene06BusinessAndClose";

/**
 * Exact 120-second (7,200 frames @ 60fps) composition:
 *   840 + 1110 + 1350 + 1350 + 1560 + 1080 = 7,290
 *   minus 5 fade transitions x 18 frames = 90
 *   = 7,200 frames exact (120.00 seconds @ 60fps)
 */
const TRANSITION_FRAMES = 18;

export const VeilPayExplainer: React.FC = () => {
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={840}>
        <Scene01Hook />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
      />

      <TransitionSeries.Sequence durationInFrames={1110}>
        <Scene02ProblemAndFlow />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
      />

      <TransitionSeries.Sequence durationInFrames={1350}>
        <Scene03LiveTreasury />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
      />

      <TransitionSeries.Sequence durationInFrames={1350}>
        <Scene04LiveContractor />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
      />

      <TransitionSeries.Sequence durationInFrames={1560}>
        <Scene05LiveVerifier />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
      />

      <TransitionSeries.Sequence durationInFrames={1080}>
        <Scene06BusinessAndClose />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
