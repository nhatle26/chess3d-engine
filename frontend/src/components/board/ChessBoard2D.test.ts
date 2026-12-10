import { describe, expect, it } from "vitest";
import {
  buildSquareStyles,
  buildUciMove,
  findKingSquare,
  getLegalTargetsFromSquare,
  getPromotionOptions,
} from "@/components/board/ChessBoard2D";

describe("buildUciMove & getPromotionOptions", () => {
  it("formats normal moves as 4-character UCI without auto-appending q", () => {
    expect(buildUciMove("e2", "e4")).toBe("e2e4");
    expect(buildUciMove("a7", "a8")).toBe("a7a8");
  });

  it("appends explicit promotion suffix when provided", () => {
    expect(buildUciMove("a7", "a8", "q")).toBe("a7a8q");
    expect(buildUciMove("a7", "a8", "n")).toBe("a7a8n");
  });

  it("extracts available promotion choices from legalMoves", () => {
    const legal = ["a7a8q", "a7a8r", "a7a8b", "a7a8n", "e2e4"];
    expect(getPromotionOptions(legal, "a7", "a8")).toEqual(["q", "r", "b", "n"]);
    expect(getPromotionOptions(legal, "e2", "e4")).toEqual([]);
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
