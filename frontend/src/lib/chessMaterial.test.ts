import { describe, expect, it } from "vitest";
import { computeMaterialFromFen } from "@/lib/chessMaterial";

describe("computeMaterialFromFen", () => {
  it("returns zero advantage and no captured pieces at starting position", () => {
    const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const summary = computeMaterialFromFen(startFen);
    expect(summary.whiteAdvantage).toBe(0);
    expect(summary.capturedByWhite).toEqual([]);
    expect(summary.capturedByBlack).toEqual([]);
  });

  it("calculates captured pieces and positive advantage when White captures Black queen", () => {
    const fen = "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const summary = computeMaterialFromFen(fen);
    expect(summary.whiteAdvantage).toBe(9);
    expect(summary.capturedByWhite).toEqual(["♛"]);
    expect(summary.capturedByBlack).toEqual([]);
  });

  it("calculates negative advantage when Black captures White rook and pawn", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPP1/1NBQKBNR w Kkq - 0 1";
    const summary = computeMaterialFromFen(fen);
    expect(summary.whiteAdvantage).toBe(-6);
    expect(summary.capturedByBlack).toEqual(["♜", "♟"]);
  });
});
