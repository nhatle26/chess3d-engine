import { describe, expect, it } from "vitest";
import {
  buildSquareStyles,
  buildUciMove,
  findKingSquare,
  getLegalTargetsFromSquare,
} from "@/components/board/ChessBoard2D";

describe("buildUciMove", () => {
  it("formats normal moves as 4-character UCI", () => {
    expect(buildUciMove("wP", "e2", "e4")).toBe("e2e4");
    expect(buildUciMove("bN", "g8", "f6")).toBe("g8f6");
  });

  it("appends queen promotion suffix when pawn reaches rank 8 or 1", () => {
    expect(buildUciMove("wP", "a7", "a8")).toBe("a7a8q");
    expect(buildUciMove("bP", "h2", "h1")).toBe("h2h1q");
  });

  it("does not append promotion suffix for non-pawn pieces", () => {
    expect(buildUciMove("wQ", "d7", "d8")).toBe("d7d8");
  });
});

describe("findKingSquare, getLegalTargetsFromSquare & buildSquareStyles", () => {
  const initialFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

  it("finds white and black king squares from FEN", () => {
    expect(findKingSquare(initialFen, "white")).toBe("e1");
    expect(findKingSquare(initialFen, "black")).toBe("e8");
  });

  it("extracts legal destination squares for a selected piece", () => {
    const targets = getLegalTargetsFromSquare(["e2e3", "e2e4", "g1f3"], "e2");
    expect(targets).toEqual(["e3", "e4"]);
  });

  it("highlights selected square, legal targets, last move, and checked king", () => {
    const styles = buildSquareStyles(initialFen, "black", true, "e2e4", "e7", ["e6", "e5"]);
    expect(styles["e2"]).toBeDefined();
    expect(styles["e4"]).toBeDefined();
    expect(styles["e7"]).toBeDefined();
    expect(styles["e6"]).toBeDefined();
    expect(styles["e5"]).toBeDefined();
    expect(styles["e8"]).toBeDefined();
    expect(styles["e1"]).toBeUndefined();
  });
});
