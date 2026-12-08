import React from "react";
import { Composition } from "remotion";
import { WellingtonShort, WELLINGTON_FRAMES } from "./videos/wellington/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="WellingtonShort" component={WellingtonShort} durationInFrames={WELLINGTON_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
