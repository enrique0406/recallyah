import { Composition } from "remotion";
import { LogoIntro } from "./LogoIntro";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="LogoIntro"
      component={LogoIntro}
      durationInFrames={160}
      fps={30}
      width={1080}
      height={1920}
    />
  );
};
