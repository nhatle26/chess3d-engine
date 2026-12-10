export interface MaterialSummary {
  capturedByWhite: string[];
  capturedByBlack: string[];
  whiteAdvantage: number;
}

const STARTING_COUNTS: Record<string, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const PIECE_VALUES: Record<string, number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
};

const UNICODE_SYMBOLS: Record<string, string> = {
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};

const PIECE_ORDER = ["q", "r", "b", "n", "p"] as const;

export function computeMaterialFromFen(fen: string): MaterialSummary {
  const placement = fen.split(" ")[0] ?? "";
  const whiteCounts: Record<string, number> = { q: 0, r: 0, b: 0, n: 0, p: 0 };
  const blackCounts: Record<string, number> = { q: 0, r: 0, b: 0, n: 0, p: 0 };

  for (const ch of placement) {
    const lower = ch.toLowerCase();
    if (!(lower in STARTING_COUNTS)) {
      continue;
    }
    if (ch === ch.toUpperCase()) {
      whiteCounts[lower] += 1;
    } else {
      blackCounts[lower] += 1;
    }
  }

  const capturedByWhite: string[] = [];
  const capturedByBlack: string[] = [];
  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const kind of PIECE_ORDER) {
    whiteMaterial += whiteCounts[kind] * PIECE_VALUES[kind];
    blackMaterial += blackCounts[kind] * PIECE_VALUES[kind];

    const missingBlack = Math.max(0, STARTING_COUNTS[kind] - blackCounts[kind]);
    for (let i = 0; i < missingBlack; i += 1) {
      capturedByWhite.push(UNICODE_SYMBOLS[kind]);
    }

    const missingWhite = Math.max(0, STARTING_COUNTS[kind] - whiteCounts[kind]);
    for (let i = 0; i < missingWhite; i += 1) {
      capturedByBlack.push(UNICODE_SYMBOLS[kind]);
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteMaterial - blackMaterial,
  };
}
