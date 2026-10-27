// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SecurityScanner } from "./security-scanner";

beforeEach(() => vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("SecurityScanner", () => {
  it.each([
    ["idle", "Security link ready"],
    ["scanning", "Verifying encrypted credentials"],
    ["success", "Identity verified"],
    ["error", "Credentials could not be verified"],
  ] as const)("announces the %s state", (state, label) => {
    render(<SecurityScanner state={state} />);
    expect(screen.getByRole("status").textContent).toContain(label);
  });
});
