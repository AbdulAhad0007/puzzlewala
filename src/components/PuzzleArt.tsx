import { memo } from 'react';
import { Circle, Defs, G, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { Puzzle } from '../data/puzzles';
import { colors, fonts } from '../theme/colors';
import { ShapeGraphicContent } from './ShapeGraphic';

/** Lays out n emoji in tidy rows that fill the free area. */
function emojiGrid(count: number, w: number, top: number, h: number) {
  const fit = (cols: number) => Math.min(w / (cols + 0.35), h / (Math.ceil(count / cols) + 0.2));
  let perRow = count <= 1 ? 1 : count <= 4 ? 2 : count <= 6 ? 3 : count <= 8 ? 4 : 5;
  if (count > 10) {
    for (let cols = 1; cols <= count; cols++) if (fit(cols) > fit(perRow)) perRow = cols;
  }
  const rows = Math.ceil(count / perRow);
  const size = fit(perRow);
  const items: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, count - row * perRow);
    const col = i - row * perRow;
    items.push({
      x: w / 2 + (col - (inRow - 1) / 2) * (w / (perRow + 0.2)),
      y: top + h / 2 + (row - (rows - 1) / 2) * (h / (rows + 0.1)),
    });
  }
  return { size, items };
}

/**
 * Artwork in board coordinates. Each piece draws this same artwork through its own clip path,
 * so finished pieces line up into one seamless picture.
 * When `prominentGlyph` is true (ages 4-5), letter/glyph puzzles center the giant character
 * right over a soft background image (e.g. big "B" with faded Ball behind it).
 */
export const PuzzleArt = memo(function PuzzleArt({ puzzle, w, h, gradientId, prominentGlyph = false }: {
  puzzle: Puzzle; w: number; h: number; gradientId: string; prominentGlyph?: boolean;
}) {
  const glyph = puzzle.glyph;
  if (puzzle.presentation === 'number' && glyph) {
    const numeralSize = Math.min(w / (glyph.length * 0.62 + 0.3), h * 0.62);
    return (
      <G>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={puzzle.art[0]} />
            <Stop offset="1" stopColor={puzzle.art[1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill={`url(#${gradientId})`} />
        <SvgText
          x={w / 2}
          y={h / 2 + numeralSize * 0.36}
          fontSize={numeralSize}
          fontFamily={fonts.black}
          textAnchor="middle"
          fill={colors.textDark}
          stroke={colors.white}
          strokeWidth={Math.max(2, numeralSize * 0.04)}
        >
          {glyph}
        </SvgText>
      </G>
    );
  }

  // Prominent letter/character focus with soft picture backdrop (e.g. 4-5 "B" over Ball background).
  const heroLetter = Boolean(prominentGlyph && glyph && puzzle.setId !== 'numbers' && puzzle.emojiCount === 1);
  if (heroLetter && glyph) {
    const isDevanagari = /[\u0900-\u097F]/.test(glyph);
    const letterSize = Math.min(w / (glyph.length * 0.72 + 0.3), h * 0.56);
    const shapeScale = (Math.min(w, h) * 0.72) / 100;
    const shapeTx = (w - 100 * shapeScale) / 2;
    const shapeTy = (h - 100 * shapeScale) / 2;
    return (
      <G>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={puzzle.art[0]} />
            <Stop offset="1" stopColor={puzzle.art[1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill={`url(#${gradientId})`} />
        {puzzle.shapeKind ? (
          <G opacity={0.28} transform={`translate(${shapeTx.toFixed(1)}, ${shapeTy.toFixed(1)}) scale(${shapeScale.toFixed(3)})`}>
            <ShapeGraphicContent kind={puzzle.shapeKind} fill={puzzle.hex ?? colors.skyBlueDark} />
          </G>
        ) : (
          <SvgText x={w / 2} y={h / 2 + h * 0.25} fontSize={h * 0.68} textAnchor="middle" opacity={0.28}>
            {puzzle.emoji}
          </SvgText>
        )}
        <SvgText
          x={w / 2}
          y={h / 2 + letterSize * 0.34}
          fontSize={letterSize}
          fontFamily={isDevanagari ? undefined : fonts.black}
          fontWeight={isDevanagari ? '800' : undefined}
          textAnchor="middle"
          fill={colors.textDark}
          stroke={colors.white}
          strokeWidth={Math.max(2.5, letterSize * 0.045)}
        >
          {glyph}
        </SvgText>
      </G>
    );
  }

  // Shapes: render vector geometry cleanly on jigsaw boards too.
  if (puzzle.shapeKind) {
    const pad = Math.min(w, h) * 0.12;
    const scale = (Math.min(w, h) - pad * 2) / 100;
    const tx = (w - 100 * scale) / 2;
    const ty = (h - 100 * scale) / 2;
    const cornerSize = glyph ? Math.min(w / (glyph.length * 0.72 + 0.3), h * 0.28) : 0;
    return (
      <G>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={puzzle.art[0]} />
            <Stop offset="1" stopColor={puzzle.art[1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill={`url(#${gradientId})`} />
        <G transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scale.toFixed(3)})`}>
          <ShapeGraphicContent kind={puzzle.shapeKind} fill={puzzle.hex ?? colors.skyBlueDark} />
        </G>
        {glyph ? (
          <SvgText
            x={cornerSize * 0.62}
            y={cornerSize * 1.02}
            fontSize={cornerSize}
            fontFamily={/[\u0900-\u097F]/.test(glyph) ? undefined : fonts.black}
            fontWeight={/[\u0900-\u097F]/.test(glyph) ? '800' : undefined}
            textAnchor="middle"
            fill={colors.textDark}
            stroke={colors.white}
            strokeWidth={Math.max(2, cornerSize * 0.04)}
          >
            {glyph}
          </SvgText>
        ) : null}
      </G>
    );
  }

  // Colors: vivid paint circle filled with exact color hex + accent emoji.
  if (puzzle.hex) {
    const r = Math.min(w, h) * 0.33;
    return (
      <G>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={puzzle.art[0]} />
            <Stop offset="1" stopColor={puzzle.art[1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill={`url(#${gradientId})`} />
        <Circle cx={w / 2} cy={h / 2} r={r} fill={puzzle.hex} stroke={colors.white} strokeWidth={Math.max(3, r * 0.09)} />
        <SvgText x={w / 2 + r * 0.65} y={h / 2 + r * 0.82} fontSize={r * 0.56} textAnchor="middle">
          {puzzle.emoji}
        </SvgText>
      </G>
    );
  }

  const wide = (glyph?.length ?? 0) > 2 || (!!glyph && puzzle.emojiCount > 10);
  const glyphSize = Math.min(w / (glyph ? glyph.length * 0.72 : 1), h * (wide ? 0.22 : 0.3));
  const top = glyph ? (wide ? glyphSize * 1.2 : 0) : 0;
  const { size, items } = emojiGrid(puzzle.emojiCount, w * (glyph && !wide ? 0.92 : 1), top, h - top);
  return (
    <G>
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={puzzle.art[0]} />
          <Stop offset="1" stopColor={puzzle.art[1]} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${gradientId})`} />
      {items.map((it, i) => (
        <SvgText
          key={i}
          x={it.x}
          y={it.y + size * 0.36}
          fontSize={size * (puzzle.emojiCount === 1 ? 0.72 : 0.82)}
          textAnchor="middle"
        >
          {puzzle.emoji}
        </SvgText>
      ))}
      {glyph ? (
        <SvgText
          x={wide ? w / 2 : glyphSize * 0.62}
          y={glyphSize * 1.02}
          fontSize={glyphSize}
          fontFamily={/[\u0900-\u097F]/.test(glyph) ? undefined : fonts.black}
          fontWeight={/[\u0900-\u097F]/.test(glyph) ? '800' : undefined}
          textAnchor="middle"
          fill={colors.textDark}
          stroke={colors.white}
          strokeWidth={Math.max(2, glyphSize * 0.04)}
        >
          {glyph}
        </SvgText>
      ) : null}
    </G>
  );
});
