import {
  AbsoluteFill,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const BG = "#18191c";
const GREEN = "#22c55e";
const ORANGE = "#f59e42";
const WHITE = "#ffffff";
const MUTED = "#b9c0cc";
const FONT =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Arial, sans-serif";

const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 40) * 60;
  return (
    <AbsoluteFill style={{ background: BG, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          width: 1100,
          height: 1100,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${GREEN}55 0%, transparent 65%)`,
          top: -250 + drift,
          left: -300,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 1000,
          height: 1000,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${ORANGE}44 0%, transparent 65%)`,
          bottom: -300 - drift,
          right: -350,
        }}
      />
    </AbsoluteFill>
  );
};

const fade = (frame: number, duration: number, out = 12) =>
  interpolate(frame, [0, 10, duration - out, duration], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

const Center: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill
    style={{
      alignItems: "center",
      justifyContent: "center",
      fontFamily: FONT,
      padding: 80,
      textAlign: "center",
    }}
  >
    {children}
  </AbsoluteFill>
);

const Logo: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 12 } });
  const textY = interpolate(frame, [10, 30], [40, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const textOpacity = interpolate(frame, [10, 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <Center>
      <div style={{ opacity: fade(frame, duration) }}>
        <Img
          src={staticFile("logo.png")}
          style={{
            width: 360,
            height: 360,
            transform: `scale(${pop})`,
            filter: `drop-shadow(0 20px 60px ${GREEN}66)`,
          }}
        />
        <div
          style={{
            marginTop: 60,
            fontSize: 120,
            fontWeight: 800,
            color: WHITE,
            letterSpacing: -3,
            opacity: textOpacity,
            transform: `translateY(${textY}px)`,
          }}
        >
          Recallyah
        </div>
      </div>
    </Center>
  );
};

const Pillars: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = [
    { label: "Rutinas", color: GREEN },
    { label: "Hábitos", color: ORANGE },
    { label: "Notas", color: WHITE },
  ];
  return (
    <Center>
      <div style={{ opacity: fade(frame, duration) }}>
        {items.map((it, i) => {
          const s = spring({ frame: frame - i * 12, fps, config: { damping: 14 } });
          return (
            <div
              key={it.label}
              style={{
                fontSize: 150,
                fontWeight: 800,
                color: it.color,
                letterSpacing: -4,
                lineHeight: 1.15,
                opacity: s,
                transform: `translateX(${(1 - s) * (i % 2 ? 160 : -160)}px)`,
              }}
            >
              {it.label}
            </div>
          );
        })}
        <div
          style={{
            marginTop: 50,
            fontSize: 52,
            color: MUTED,
            opacity: interpolate(frame, [40, 60], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          en un solo sistema
        </div>
      </div>
    </Center>
  );
};

const Gecko: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const wobble = Math.sin(frame / 2.5) * (frame < 22 ? 6 : 0);
  const breakIdx = Math.min(16, Math.max(1, Math.floor((frame - 22) / 1.5) + 1));
  const hatched = frame >= 22 + 24;
  const geckoPop = spring({ frame: frame - 46, fps, config: { damping: 10 } });
  let src = staticFile("egg.png");
  if (frame >= 22) src = staticFile(`break/${breakIdx}.png`);
  if (hatched) src = staticFile("gecko.png");
  return (
    <Center>
      <div style={{ opacity: fade(frame, duration) }}>
        <Img
          src={src}
          style={{
            height: 1000,
            transform: hatched
              ? `scale(${0.7 + geckoPop * 0.3})`
              : `rotate(${wobble}deg)`,
          }}
        />
        <div style={{ fontSize: 84, fontWeight: 800, color: WHITE, marginTop: 30 }}>
          Una mascota que crece
        </div>
        <div style={{ fontSize: 84, fontWeight: 800, color: GREEN }}>con tu racha</div>
      </div>
    </Center>
  );
};

const ComingSoon: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 10 } });
  const pulse = 1 + Math.sin(frame / 8) * 0.025;
  return (
    <Center>
      <div style={{ position: "relative", display: "inline-block" }}>
        <div
          style={{
            fontSize: 150,
            fontWeight: 900,
            color: WHITE,
            letterSpacing: -5,
            transform: `scale(${s * pulse})`,
            textShadow: `0 0 ${40 + Math.sin(frame / 8) * 20}px ${GREEN}66`,
          }}
        >
          Próxima<span style={{ color: GREEN }}>mente</span>
        </div>
      </div>
      <div
        style={{
          marginTop: 70,
          fontSize: 56,
          color: MUTED,
          opacity: interpolate(frame, [20, 40], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Recallyah · Muy pronto en tu móvil
      </div>
    </Center>
  );
};

export const Proximamente: React.FC = () => (
  <AbsoluteFill>
    <Background />
    <Sequence from={0} durationInFrames={75}>
      <Logo duration={75} />
    </Sequence>
    <Sequence from={75} durationInFrames={75}>
      <Pillars duration={75} />
    </Sequence>
    <Sequence from={150} durationInFrames={65}>
      <Gecko duration={65} />
    </Sequence>
    <Sequence from={215} durationInFrames={55}>
      <ComingSoon />
    </Sequence>
  </AbsoluteFill>
);
