import { describe, expect, it } from "vitest";
import { parseFenPieces, squareToWorldPosition } from "@/components/board/ChessBoard3D";

describe("ChessBoard3D helpers", () => {
  it("parses all 32 pieces from starting FEN", () => {
    const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const pieces = parseFenPieces(startFen);
    expect(pieces).toHaveLength(32);

    const whiteKing = pieces.find((p) => p.square === "e1");
    expect(whiteKing).toEqual({ square: "e1", kind: "k", color: "white" });

    const blackQueen = pieces.find((p) => p.square === "d8");
    expect(blackQueen).toEqual({ square: "d8", kind: "q", color: "black" });
  });

  it("maps squares to world coordinates for white and black orientations", () => {
    expect(squareToWorldPosition("a1", "white")).toEqual([-3.5, 0, 3.5]);
    expect(squareToWorldPosition("h8", "white")).toEqual([3.5, 0, -3.5]);

    expect(squareToWorldPosition("a1", "black")).toEqual([3.5, 0, -3.5]);
    expect(squareToWorldPosition("h8", "black")).toEqual([-3.5, 0, 3.5]);
  });
});
