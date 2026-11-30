import { memo } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import type { ShapeKind } from '../data/pictureSets';
import { colors } from '../theme/colors';

function polygonPts(sides: number, cx: number, cy: number, r: number, startDeg = -90): string {
  return Array.from({ length: sides }, (_, i) => {
    const a = ((startDeg + (360 * i) / sides) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

function starPts(cx: number, cy: number, outer: number, inner: number, points = 5): string {
  return Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((-90 + (180 * i) / points) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

const ARROW_ROT: Record<string, number> = {
  'right-arrow': 0,
  'down-arrow': 90,
  'left-arrow': 180,
  'up-arrow': -90,
};

/** Inner SVG shape primitives in 100x100 coordinates; embeddable inside any <Svg> (e.g. PuzzleArt). */
export const ShapeGraphicContent = memo(function ShapeGraphicContent({
  kind,
  fill,
}: {
  kind: ShapeKind;
  fill: string;
}) {
  const stroke = colors.white;
  const common = { fill, stroke, strokeWidth: 3.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

  return (
    <G>
      {kind === 'circle' && <Circle cx={50} cy={50} r={38} {...common} />}
      {kind === 'sphere' && (
        <G>
          <Circle cx={50} cy={50} r={38} {...common} />
          <Ellipse cx={50} cy={50} rx={38} ry={14} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={2.5} strokeDasharray="5 4" />
          <Circle cx={37} cy={36} r={9} fill="rgba(255,255,255,0.45)" />
        </G>
      )}
      {kind === 'ring' && (
        <G>
          <Circle cx={50} cy={50} r={37} fill="none" stroke={fill} strokeWidth={13} />
          <Circle cx={50} cy={50} r={43.5} fill="none" stroke={stroke} strokeWidth={2.5} />
        </G>
      )}
      {kind === 'square' && <Rect x={14} y={14} width={72} height={72} rx={10} {...common} />}
      {kind === 'rectangle' && <Rect x={8} y={24} width={84} height={52} rx={8} {...common} />}
      {kind === 'capsule' && <Rect x={10} y={30} width={80} height={40} rx={20} {...common} />}
      {kind === 'oval' && <Ellipse cx={50} cy={50} rx={42} ry={28} {...common} />}
      {kind === 'semicircle' && <Path d="M12,68 A38,38 0 0,1 88,68 Z" {...common} />}
      {kind === 'arch' && <Path d="M16,84 V48 A34,34 0 0,1 84,48 V84 H64 V48 A14,14 0 0,0 36,48 V84 Z" {...common} />}
      {kind === 'triangle' && <Polygon points={polygonPts(3, 50, 58, 42)} {...common} />}
      {kind === 'pentagon' && <Polygon points={polygonPts(5, 50, 53, 40)} {...common} />}
      {kind === 'hexagon' && <Polygon points={polygonPts(6, 50, 50, 40)} {...common} />}
      {kind === 'heptagon' && <Polygon points={polygonPts(7, 50, 52, 40)} {...common} />}
      {kind === 'octagon' && <Polygon points={polygonPts(8, 50, 50, 40, -67.5)} {...common} />}
      {kind === 'nonagon' && <Polygon points={polygonPts(9, 50, 51, 40)} {...common} />}
      {kind === 'decagon' && <Polygon points={polygonPts(10, 50, 50, 40)} {...common} />}
      {kind === 'diamond' && <Polygon points="50,10 84,50 50,90 16,50" {...common} />}
      {kind === 'rhombus' && <Polygon points="50,12 88,50 50,88 12,50" {...common} />}
      {kind === 'kite' && <Polygon points="50,10 80,38 50,92 20,38" {...common} />}
      {kind === 'trapezoid' && <Polygon points="28,24 72,24 90,76 10,76" {...common} />}
      {kind === 'parallelogram' && <Polygon points="28,24 88,24 72,76 12,76" {...common} />}
      {kind === 'star' && <Polygon points={starPts(50, 52, 42, 18, 5)} {...common} />}
      {kind === 'sparkle' && <Polygon points={starPts(50, 50, 42, 14, 4)} {...common} />}
      {kind === 'heart' && (
        <Path
          d="M50,86 C50,86 12,62 12,35 C12,21 23,13 35,13 C43,13 48,18 50,23 C52,18 57,13 65,13 C77,13 88,21 88,35 C88,62 50,86 50,86 Z"
          {...common}
        />
      )}
      {kind === 'crescent' && <Path d="M62,14 A36,36 0 1,0 84,72 A27,27 0 1,1 62,14 Z" {...common} />}
      {(kind === 'cross' || kind === 'plus') && (
        <Path d="M38,14 H62 V38 H86 V62 H62 V86 H38 V62 H14 V38 H38 Z" {...common} />
      )}
      {kind === 'minus' && <Rect x={14} y={38} width={72} height={24} rx={12} {...common} />}
      {kind === 'cube' && (
        <G>
          <Polygon points="50,12 84,30 84,70 50,88 16,70 16,30" {...common} />
          <Line x1={16} y1={30} x2={50} y2={48} stroke={stroke} strokeWidth={3} />
          <Line x1={84} y1={30} x2={50} y2={48} stroke={stroke} strokeWidth={3} />
          <Line x1={50} y1={48} x2={50} y2={88} stroke={stroke} strokeWidth={3} />
        </G>
      )}
      {kind === 'cone' && (
        <G>
          <Path d="M50,12 L82,74 A32,12 0 0,1 18,74 Z" {...common} />
          <Ellipse cx={50} cy={74} rx={32} ry={11} fill="rgba(255,255,255,0.28)" stroke={stroke} strokeWidth={3} />
        </G>
      )}
      {kind === 'cylinder' && (
        <G>
          <Path d="M20,26 V74 A30,11 0 0,0 80,74 V26 Z" {...common} />
          <Ellipse cx={50} cy={26} rx={30} ry={11} fill="rgba(255,255,255,0.3)" stroke={stroke} strokeWidth={3} />
        </G>
      )}
      {kind === 'pyramid' && (
        <G>
          <Polygon points="50,12 86,74 50,88 14,74" {...common} />
          <Line x1={50} y1={12} x2={50} y2={88} stroke={stroke} strokeWidth={3} />
        </G>
      )}
      {kind === 'prism' && (
        <G>
          <Polygon points="34,18 68,18 88,78 54,78 14,78" {...common} />
          <Line x1={34} y1={18} x2={54} y2={78} stroke={stroke} strokeWidth={3} />
        </G>
      )}
      {kind in ARROW_ROT && (
        <G rotation={ARROW_ROT[kind]} origin="50, 50">
          <Path d="M12,38 H54 V20 L88,50 L54,80 V62 H12 Z" {...common} />
        </G>
      )}
      {kind === 'spiral' && (
        <Path
          d="M50,50 C50,42 60,42 60,50 C60,62 42,64 40,50 C38,32 64,28 70,48 C76,72 36,80 28,54 C20,24 68,12 84,46"
          fill="none"
          stroke={fill}
          strokeWidth={7}
          strokeLinecap="round"
        />
      )}
      {kind === 'wave' && (
        <Path
          d="M10,54 Q24,26 38,54 T66,54 T90,54"
          fill="none"
          stroke={fill}
          strokeWidth={11}
          strokeLinecap="round"
        />
      )}
      {kind === 'cloud' && (
        <Path d="M28,74 H74 A16,16 0 0,0 76,42 A22,22 0 0,0 34,36 A18,18 0 0,0 28,74 Z" {...common} />
      )}
      {kind === 'sun' && (
        <G>
          <Circle cx={50} cy={50} r={22} {...common} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <Line
                key={deg}
                x1={50 + 28 * Math.cos(rad)}
                y1={50 + 28 * Math.sin(rad)}
                x2={50 + 40 * Math.cos(rad)}
                y2={50 + 40 * Math.sin(rad)}
                stroke={fill}
                strokeWidth={6}
                strokeLinecap="round"
              />
            );
          })}
        </G>
      )}
      {kind === 'lightning' && <Polygon points="56,10 24,54 48,54 38,90 76,44 52,44" {...common} />}
      {kind === 'droplet' && <Path d="M50,12 C50,12 80,48 80,64 A30,30 0 1,1 20,64 C20,48 50,12 50,12 Z" {...common} />}
      {kind === 'leaf' && (
        <G>
          <Path d="M22,78 C20,38 48,16 82,18 C82,54 60,80 22,78 Z" {...common} />
          <Line x1={22} y1={78} x2={68} y2={32} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
        </G>
      )}
      {kind === 'clover' && (
        <G>
          <Circle cx={50} cy={28} r={16} {...common} />
          <Circle cx={28} cy={52} r={16} {...common} />
          <Circle cx={72} cy={52} r={16} {...common} />
          <Path d="M50,52 V88" stroke={fill} strokeWidth={7} strokeLinecap="round" />
        </G>
      )}
      {kind === 'flower' && (
        <G>
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return <Circle key={deg} cx={50 + 24 * Math.cos(rad)} cy={50 + 24 * Math.sin(rad)} r={15} {...common} />;
          })}
          <Circle cx={50} cy={50} r={14} fill={colors.sunshine} stroke={stroke} strokeWidth={3} />
        </G>
      )}
      {kind === 'crown' && <Polygon points="14,76 18,32 36,52 50,22 64,52 82,32 86,76" {...common} />}
      {kind === 'shield' && <Path d="M20,18 H80 V48 C80,70 50,88 50,88 C50,88 20,70 20,48 Z" {...common} />}
      {kind === 'bell' && (
        <G>
          <Path d="M30,44 A20,20 0 0,1 70,44 L78,70 H22 Z" {...common} />
          <Circle cx={50} cy={78} r={8} {...common} />
        </G>
      )}
      {kind === 'checkmark' && (
        <G>
          <Circle cx={50} cy={50} r={38} {...common} />
          <Path d="M30,52 L44,66 L72,34" fill="none" stroke={stroke} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        </G>
      )}
    </G>
  );
});

/** Renders a crisp vector geometric or playful shape inside a 100x100 SVG box. */
export const ShapeGraphic = memo(function ShapeGraphic({
  kind,
  fill,
  size,
}: {
  kind: ShapeKind;
  fill: string;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <ShapeGraphicContent kind={kind} fill={fill} />
    </Svg>
  );
});
