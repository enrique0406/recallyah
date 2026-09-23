import { Composition } from "remotion";
import { DURATION, LogoIntro } from "./LogoIntro";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="LogoIntro"
      component={LogoIntro}
      durationInFrames={DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
  );
};
