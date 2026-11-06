import { Composition } from "remotion";
import { Proximamente } from "./Proximamente";
import { IphoneDuo, IPHONE_DUO_FRAMES } from "./IphoneDuo";

import { IphoneDuoTour, IPHONE_DUO_TOUR_FRAMES } from "./IphoneDuoTour";

import { IphoneDuoAnuncio, IPHONE_DUO_ANUNCIO_FRAMES } from "./IphoneDuoAnuncio";

export const FPS = 30;

export const Root: React.FC = () => (
  <>
  <Composition
    id="Proximamente"
    component={Proximamente}
    durationInFrames={FPS * 9}
    fps={FPS}
    width={1080}
    height={1920}
  />
  <Composition
    id="IphoneDuo"
    component={IphoneDuo}
    durationInFrames={IPHONE_DUO_FRAMES}
    fps={FPS}
    width={1920}
    height={1080}
  />
  <Composition
    id="IphoneDuoTour"
    component={IphoneDuoTour}
    durationInFrames={IPHONE_DUO_TOUR_FRAMES}
    fps={FPS}
    width={1920}
    height={1080}
  />
  <Composition
    id="IphoneDuoAnuncio"
    component={IphoneDuoAnuncio}
    durationInFrames={IPHONE_DUO_ANUNCIO_FRAMES}
    fps={FPS}
    width={1920}
    height={1080}
  />
  </>
);
