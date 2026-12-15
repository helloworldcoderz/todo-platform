import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ConfirmationMessage from "../../src/components/ConfirmationMessage.jsx";

describe("ConfirmationMessage", () => {
  it("renders a polite live-region message", () => {
    render(<ConfirmationMessage message="Saved" />);
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
  });

  it("renders nothing without a message", () => {
    const { container } = render(<ConfirmationMessage />);
    expect(container).toBeEmptyDOMElement();
  });
});
