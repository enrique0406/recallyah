import { Composition } from "remotion";
import { DURATION, FPS, LogoIntro } from "./LogoIntro";
import { LogoRise, RISE_DURATION, RISE_FPS } from "./LogoRise";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="LogoIntro"
        component={LogoIntro}
        durationInFrames={DURATION}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="LogoRise"
        component={LogoRise}
        durationInFrames={RISE_DURATION}
        fps={RISE_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
