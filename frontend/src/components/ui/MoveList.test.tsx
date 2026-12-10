import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MoveList } from "@/components/ui/MoveList";

describe("MoveList", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders moves in ascending order and calls onSelectPly on click", () => {
    const onSelectPly = vi.fn();
    render(
      <MoveList
        moves={[
          { uci: "e2e4", san: "e4" },
          { uci: "e7e5", san: "e5" },
          { uci: "g1f3", san: "Nf3" },
        ]}
        activePly={2}
        onSelectPly={onSelectPly}
      />,
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["e4", "e5", "Nf3"]);
    expect(buttons[1].className).toContain("bg-sky-600");

    fireEvent.click(buttons[2]);
    expect(onSelectPly).toHaveBeenCalledWith(3);
  });
});
