import { Defs, G, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { memo } from 'react';
import type { Puzzle } from '../data/puzzles';
import { colors, fonts } from '../theme/colors';

/** Lays out n emoji in tidy rows that fill the free area. */
function emojiGrid(count: number, w: number, top: number, h: number) {
  const fit = (cols: number) => Math.min(w / (cols + 0.35), h / (Math.ceil(count / cols) + 0.2));
  let perRow = count <= 1 ? 1 : count <= 4 ? 2 : count <= 6 ? 3 : count <= 8 ? 4 : 5;
  if (count > 10) {
    // Bigger counts: pick the column count that gives the largest emoji in the free area.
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
 */
export const PuzzleArt = memo(function PuzzleArt({ puzzle, w, h, gradientId }: {
  puzzle: Puzzle; w: number; h: number; gradientId: string;
}) {
  const glyph = puzzle.glyph;
  if (puzzle.presentation === 'number' && glyph) {
    // Number-only levels (31+): one big numeral, no picture.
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
  // Long glyphs, and pictures with many emoji, put the glyph in a band on top so it never covers them.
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
          fontFamily={fonts.black}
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
