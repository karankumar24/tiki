import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PauseAndAsk } from "@/components/PauseAndAsk";

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("PauseAndAsk", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not start duplicate asks while frame capture is pending", () => {
    const frame = deferred<Blob | null>();
    const getCurrentFrame = vi.fn().mockReturnValue(frame.promise);
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        id: "m_1",
        tMs: 0,
        title: "Press trigger",
        summary: "A pressing cue appears.",
        overlays: [],
        voiceScript: "The trigger is the back pass.",
        voicePersona: "architect",
        confidence: 0.8,
      }),
    } as unknown as Response);

    render(
      <PauseAndAsk
        open
        onClose={vi.fn()}
        onAnswer={vi.fn()}
        voicePersona="architect"
        getCurrentFrame={getCurrentFrame}
      />,
    );

    const quickAsk = screen.getByRole("button", {
      name: "What's the press trigger here?",
    });
    fireEvent.click(quickAsk);
    fireEvent.click(quickAsk);

    expect(getCurrentFrame).toHaveBeenCalledTimes(1);
  });
});
