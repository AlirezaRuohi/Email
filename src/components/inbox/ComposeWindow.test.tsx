import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ComposeWindow, type ComposeDraft } from "./ComposeWindow";
import { sectionStore } from "../../services/sectionStore";

describe("ComposeWindow", () => {
  beforeEach(() => {
    sectionStore.reset();
  });

  it("flushes pending recipientInput synchronously when clicking Send (fixes onBlur race)", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn<(draft: ComposeDraft) => void>();
    render(
      <ComposeWindow
        request={{ mode: "new" }}
        templates={[]}
        onClose={() => {}}
        onSend={onSend}
        onSaveDraft={() => {}}
      />,
    );

    const toInput = screen.getByLabelText("گیرنده (To)");
    await user.type(toInput, "direct@ustmb.ac.ir");
    await user.type(screen.getByLabelText("موضوع"), "تست ارسال");
    await user.click(screen.getByRole("button", { name: "ارسال نامه" }));

    expect(onSend).toHaveBeenCalledTimes(1);
    const payload = onSend.mock.calls[0][0];
    expect(payload.to).toContain("direct@ustmb.ac.ir");
    expect(payload.bodyHtml).toBeDefined();
    expect(payload.fromEmail).toBeTruthy();
  });

  it("warns inline when an invalid email chip is entered", async () => {
    const user = userEvent.setup();
    render(
      <ComposeWindow
        request={{ mode: "new" }}
        templates={[]}
        onClose={() => {}}
        onSend={() => {}}
        onSaveDraft={() => {}}
      />,
    );

    const toInput = screen.getByLabelText("گیرنده (To)");
    await user.type(toInput, "not-an-email{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("نشانی نامعتبر");
  });

  it("closes only the preview modal on Escape instead of the entire ComposeWindow", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <ComposeWindow
        request={{ mode: "new" }}
        templates={[]}
        onClose={onClose}
        onSend={() => {}}
        onSaveDraft={() => {}}
      />,
    );

    await user.click(screen.getByRole("button", { name: "پیش‌نمایش" }));
    expect(screen.getByRole("dialog", { name: "پیش‌نمایش نامه" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "پیش‌نمایش نامه" })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("loads identities and signatures from sectionStore", async () => {
    render(
      <ComposeWindow
        request={{ mode: "new" }}
        templates={[]}
        onClose={() => {}}
        onSend={() => {}}
        onSaveDraft={() => {}}
      />,
    );

    expect(screen.getByLabelText("فرستنده")).toBeInTheDocument();
    expect(screen.getByLabelText("انتخاب امضا")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /معاونت آموزشی/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "امضای آموزشی" })).toBeInTheDocument();
  });
});
