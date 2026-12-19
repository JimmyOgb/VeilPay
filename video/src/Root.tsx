import React from "react";
import { Composition } from "remotion";
import { VeilPayExplainer } from "./VeilPayExplainer";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="VeilPayExplainer"
      component={VeilPayExplainer}
      durationInFrames={7200}
      fps={60}
      width={1920}
      height={1080}
    />
  );
};
