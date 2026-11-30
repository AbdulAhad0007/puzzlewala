import { Feather } from '@expo/vector-icons';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
import { colors, fonts, radii, shadow } from '../theme/colors';
import { buildWritePlan, sliceStroke, type Pt } from '../utils/autoWrite';

interface Props {
  /** Text or glyph to write automatically (e.g., "A", "25", "LION", "अ"). */
  text: string;
  /** Increment to replay the auto-writing animation from the start. */
  replayKey: number;
  /** Accent color used for strokes and pencil nib. */
  accentColor: string;
  /** Card height allocated for the writing slate. */
  height: number;
  /** Card width allocated for the writing slate. */
  maxWidth: number;
  /** Called once each time the auto-writing sequence finishes. */
  onComplete: () => void;
}

export const AutoWriteCharacter = memo(function AutoWriteCharacter(props: Props) {
  // Keyed on text + replayKey so progress initializes cleanly on mount without setState-in-effect.
  return <AutoWriteCanvas key={`${props.text}-${props.replayKey}`} {...props} />;
});

function AutoWriteCanvas({ text, accentColor, height, maxWidth, onComplete }: Props) {
  const plan = useMemo(() => buildWritePlan(text), [text]);
  const [progress, setProgress] = useState(0);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const charCount = [...text.trim()].filter((c) => c !== ' ').length;
    const duration = plan.kind === 'vector'
      ? Math.min(2200, Math.max(1250, 900 + Math.max(charCount * 165, plan.strokes.length * 190)))
      : 1350;

    let rafId = 0;
    let done = false;
    const start = Date.now();

    const tick = () => {
      const elapsed = Date.now() - start;
      const p = Math.min(1, elapsed / duration);
      setProgress(p);
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!done) {
        done = true;
        onCompleteRef.current();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [text, plan]);

  const slateH = Math.max(120, height);
  const slateW = Math.min(maxWidth, 420);

  if (plan.kind === 'text') {
    const glyphsLen = [...plan.text].length;
    const fontSize = glyphsLen <= 1 ? Math.min(86, slateH * 0.52) : glyphsLen <= 2 ? Math.min(76, slateH * 0.46) : Math.min(64, slateH * 0.4);
    const lineHeight = Math.round(fontSize * 1.35);
    const sweepBoxW = Math.min(slateW - 36, Math.max(150, fontSize * Math.max(1.6, glyphsLen * 1.2)));
    const revealW = Math.round(sweepBoxW * progress);
    const writing = progress < 1;
    const nibX = Math.max(12, Math.min(sweepBoxW - 12, revealW));
    const nibY = slateH * 0.48 + Math.sin(progress * Math.PI * 5) * 14;

    return (
      <View style={[styles.slate, { width: slateW, height: slateH, borderColor: accentColor }]}>
        <SlateLines width={slateW} height={slateH} />
        <View style={[styles.hindiCenter, { width: sweepBoxW, height: slateH }]}>
          <View style={[styles.hindiClip, styles.hindiGuideLayer, { width: sweepBoxW }]} pointerEvents="none">
            <Text
              style={[styles.hindiGlyph, { fontSize, lineHeight, width: sweepBoxW, color: 'rgba(37, 119, 176, 0.16)' }]}
              allowFontScaling={false}
            >
              {plan.text}
            </Text>
          </View>
          <View style={[styles.hindiClip, { width: revealW }]}>
            <Text
              style={[styles.hindiGlyph, { fontSize, lineHeight, width: sweepBoxW, color: accentColor }]}
              allowFontScaling={false}
            >
              {plan.text}
            </Text>
          </View>
          {writing && (
            <View
              pointerEvents="none"
              style={[styles.textPenBadge, { left: nibX - 15, top: nibY - 15, backgroundColor: colors.sunshine }]}
            >
              <Feather name="edit-3" size={16} color={colors.textDark} />
            </View>
          )}
        </View>
      </View>
    );
  }

  const svgPadX = 18;
  const availW = slateW - svgPadX * 2;
  const availH = slateH - 18;
  const aspect = plan.viewWidth / 120;
  let drawH = availH;
  let drawW = drawH * aspect;
  if (drawW > availW) {
    drawW = availW;
    drawH = drawW / aspect;
  }

  const targetLen = plan.totalLen * progress;
  let consumed = 0;
  let tip: Pt | null = null;
  const strokeEls: { d: string; key: number }[] = [];

  for (let i = 0; i < plan.strokes.length; i++) {
    const st = plan.strokes[i];
    if (consumed >= targetLen) break;
    const remaining = targetLen - consumed;
    if (remaining >= st.len) {
      strokeEls.push({ d: st.fullPath, key: i });
      tip = st.pts[st.pts.length - 1];
      consumed += st.len;
    } else {
      const sliced = sliceStroke(st, remaining / st.len);
      if (sliced.d) strokeEls.push({ d: sliced.d, key: i });
      tip = sliced.tip;
      consumed = targetLen;
      break;
    }
  }

  const writing = progress < 1 && tip !== null;

  return (
    <View style={[styles.slate, { width: slateW, height: slateH, borderColor: accentColor }]}>
      <SlateLines width={slateW} height={slateH} />
      <Svg width={drawW} height={drawH} viewBox={`0 0 ${plan.viewWidth} 120`}>
        {plan.strokes.map((st, idx) => (
          <Path
            key={`guide-${idx}`}
            d={st.fullPath}
            fill="none"
            stroke="rgba(37, 119, 176, 0.17)"
            strokeWidth={plan.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="6 6"
          />
        ))}
        {strokeEls.map((el) => (
          <Path
            key={`ink-${el.key}`}
            d={el.d}
            fill="none"
            stroke={accentColor}
            strokeWidth={plan.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {writing && tip && (
          <G x={tip[0]} y={tip[1]}>
            <Circle r={11} fill={colors.sunshine} opacity={0.45} />
            <Circle r={6.5} fill={colors.sunshineDark} stroke={colors.white} strokeWidth={2} />
          </G>
        )}
      </Svg>
    </View>
  );
}

function SlateLines({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Line x1={16} y1={height * 0.22} x2={width - 16} y2={height * 0.22} stroke="rgba(114, 188, 232, 0.24)" strokeWidth={1.5} />
      <Line x1={16} y1={height * 0.5} x2={width - 16} y2={height * 0.5} stroke="rgba(114, 188, 232, 0.34)" strokeWidth={1.5} strokeDasharray="6 6" />
      <Line x1={16} y1={height * 0.8} x2={width - 16} y2={height * 0.8} stroke="rgba(240, 149, 181, 0.34)" strokeWidth={2} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  slate: {
    backgroundColor: colors.white,
    borderRadius: radii.xl,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadow,
  },
  hindiCenter: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  hindiGuideLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  hindiGlyph: {
    fontFamily: fonts.black,
    textAlign: 'center',
    includeFontPadding: false,
  },
  hindiClip: {
    position: 'relative',
    height: '100%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  textPenBadge: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
    ...shadow,
  },
});
