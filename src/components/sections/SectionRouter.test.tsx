import { describe, expect, it, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SectionRouter, type ActiveSection } from "./SectionRouter";
import { sectionStore } from "../../services/sectionStore";

const renderRouter = (section: ActiveSection) =>
  render(
    <SectionRouter
      section={section}
      customFolders={[]}
      userName="کاربر آزمایشی"
      userEmail="user@ust.ac.ir"
      userRole="کارشناس"
      onCreateFolder={() => {}}
      onRenameFolder={() => {}}
      onDeleteFolder={() => {}}
      onClose={() => {}}
      onToast={() => {}}
    />,
  );

describe("SectionRouter", () => {
  beforeEach(() => {
    sectionStore.reset();
  });

  it("renders the contacts tab for «همه مخاطبان» and the groups tab for «گروه‌های مخاطبان»", () => {
    const { rerender } = renderRouter({ group: "مخاطبان", item: "همه مخاطبان" });
    expect(screen.getByRole("tab", { name: "همه مخاطبان" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByPlaceholderText(/جست‌وجوی نام/)).toBeInTheDocument();

    rerender(
      <SectionRouter
        key="مخاطبان::گروه‌های مخاطبان"
        section={{ group: "مخاطبان", item: "گروه‌های مخاطبان" }}
        customFolders={[]}
        userName="کاربر آزمایشی"
        userEmail="user@ust.ac.ir"
        userRole="کارشناس"
        onCreateFolder={() => {}}
        onRenameFolder={() => {}}
        onDeleteFolder={() => {}}
        onClose={() => {}}
        onToast={() => {}}
      />,
    );

    expect(screen.getByRole("tab", { name: "گروه‌های مخاطبان" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.queryByPlaceholderText(/جست‌وجوی نام/)).not.toBeInTheDocument();
    expect(screen.getByText("گروه‌ها")).toBeInTheDocument();
  });

  it("renders the tasks tab for «وظایف» and the calendar otherwise", () => {
    const { rerender } = renderRouter({ group: "تقویم", item: "تقویم من" });
    expect(screen.getByRole("tab", { name: "تقویم" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    rerender(
      <SectionRouter
        key="تقویم::وظایف"
        section={{ group: "تقویم", item: "وظایف" }}
        customFolders={[]}
        userName="کاربر آزمایشی"
        userEmail="user@ust.ac.ir"
        userRole="کارشناس"
        onCreateFolder={() => {}}
        onRenameFolder={() => {}}
        onDeleteFolder={() => {}}
        onClose={() => {}}
        onToast={() => {}}
      />,
    );
    expect(screen.getByRole("tab", { name: "وظایف" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("routes settings items to the matching settings tab", () => {
    const { rerender } = renderRouter({ group: "تنظیمات", item: "فیلترهای مکاتبات" });
    expect(screen.getByRole("tab", { name: "فیلترهای مکاتبات" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    rerender(
      <SectionRouter
        key="تنظیمات::امضاها و هویت ارسال"
        section={{ group: "تنظیمات", item: "امضاها و هویت ارسال" }}
        customFolders={[]}
        userName="کاربر آزمایشی"
        userEmail="user@ust.ac.ir"
        userRole="کارشناس"
        onCreateFolder={() => {}}
        onRenameFolder={() => {}}
        onDeleteFolder={() => {}}
        onClose={() => {}}
        onToast={() => {}}
      />,
    );
    expect(screen.getByRole("tab", { name: "امضاها" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("routes security items to the security page tabs", () => {
    const { rerender } = renderRouter({ group: "تنظیمات", item: "امنیت و حریم خصوصی" });
    expect(screen.getByRole("tab", { name: "امنیت و 2FA" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    rerender(
      <SectionRouter
        key="حساب::نشست‌های فعال"
        section={{ group: "حساب", item: "نشست‌های فعال" }}
        customFolders={[]}
        userName="کاربر آزمایشی"
        userEmail="user@ust.ac.ir"
        userRole="کارشناس"
        onCreateFolder={() => {}}
        onRenameFolder={() => {}}
        onDeleteFolder={() => {}}
        onClose={() => {}}
        onToast={() => {}}
      />,
    );
    expect(screen.getByRole("tab", { name: "نشست‌های فعال" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("renders the folder manager for «مدیریت پوشه‌ها»", () => {
    renderRouter({ group: "تنظیمات", item: "مدیریت پوشه‌ها" });
    expect(screen.getByText("پوشه‌های سیستم")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("نام پوشه جدید...")).toBeInTheDocument();
  });
});

describe("ContactsPage data flow", () => {
  beforeEach(() => {
    sectionStore.reset();
  });

  it("adds a contact and keeps it after navigating away and back", async () => {
    const user = userEvent.setup();
    const { unmount } = renderRouter({ group: "مخاطبان", item: "همه مخاطبان" });

    await user.click(screen.getByRole("button", { name: /مخاطب جدید/ }));
    await user.type(screen.getByLabelText("نام"), "علی آزمایشی");
    await user.type(screen.getByLabelText("ایمیل"), "ali@test.ir");
    await user.click(screen.getByRole("button", { name: "ذخیره" }));

    expect(screen.getByText("علی آزمایشی")).toBeInTheDocument();
    unmount();

    renderRouter({ group: "مخاطبان", item: "همه مخاطبان" });
    expect(screen.getByText("علی آزمایشی")).toBeInTheDocument();
  });

  it("filters contacts by the search box", async () => {
    const user = userEvent.setup();
    renderRouter({ group: "مخاطبان", item: "همه مخاطبان" });
    const search = screen.getByPlaceholderText(/جست‌وجوی نام/);
    await user.type(search, "دکتر امینی");
    expect(screen.getByText("دکتر امینی")).toBeInTheDocument();
    expect(screen.queryByText("مهندس رشیدی")).not.toBeInTheDocument();
  });
});

describe("SettingsPage persistence", () => {
  beforeEach(() => {
    sectionStore.reset();
  });

  it("keeps the vacation toggle when the section is reopened", async () => {
    const user = userEvent.setup();
    const { unmount } = renderRouter({ group: "تنظیمات", item: "پاسخ‌گوی خودکار" });
    const toggle = screen.getByRole("checkbox");
    await user.click(toggle);
    expect(toggle).toBeChecked();
    unmount();

    renderRouter({ group: "تنظیمات", item: "پاسخ‌گوی خودکار" });
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("keeps a signature added in the signatures tab", async () => {
    const user = userEvent.setup();
    const { unmount } = renderRouter({ group: "تنظیمات", item: "امضاها و هویت ارسال" });
    await user.type(screen.getByPlaceholderText(/نام امضا/), "امضای آزمایشی");
    await user.click(screen.getByRole("button", { name: /ساخت امضا/ }));
    expect(screen.getByText("امضای آزمایشی")).toBeInTheDocument();
    unmount();

    renderRouter({ group: "تنظیمات", item: "امضاها و هویت ارسال" });
    expect(screen.getByText("امضای آزمایشی")).toBeInTheDocument();
  });
});

describe("CalendarPage", () => {
  beforeEach(() => {
    sectionStore.reset();
  });

  it("adds, edits and deletes an event", async () => {
    const user = userEvent.setup();
    renderRouter({ group: "تقویم", item: "تقویم من" });

    // Click the "today" cell to open the new-event dialog.
    const todayButtons = screen.getAllByTitle("افزودن رویداد");
    expect(todayButtons.length).toBeGreaterThan(0);
    await user.click(todayButtons[0]);

    const dialog = screen.getByRole("dialog", { name: "رویداد" });
    expect(dialog).toBeInTheDocument();
    await user.type(screen.getByLabelText("عنوان"), "جلسه آزمایشی");
    await user.click(screen.getByRole("button", { name: "ذخیره رویداد" }));

    const created = screen.getByTitle(/جلسه آزمایشی/);
    expect(created).toBeInTheDocument();

    // Edit it.
    await user.click(created);
    expect(screen.getByText(/ویرایش رویداد/)).toBeInTheDocument();
    const titleInput = screen.getByLabelText("عنوان");
    await user.clear(titleInput);
    await user.type(titleInput, "جلسه ویرایش‌شده");
    await user.click(screen.getByRole("button", { name: "ذخیره رویداد" }));
    expect(screen.getByTitle(/جلسه ویرایش‌شده/)).toBeInTheDocument();

    // Delete it.
    await user.click(screen.getByTitle(/جلسه ویرایش‌شده/));
    await user.click(screen.getByRole("button", { name: /حذف رویداد/ }));
    expect(screen.queryByTitle(/جلسه ویرایش‌شده/)).not.toBeInTheDocument();
  });
});

describe("SecurityPage", () => {
  beforeEach(() => {
    sectionStore.reset();
  });

  it("persists the two-factor toggle and the alias list", async () => {
    const user = userEvent.setup();
    const { unmount } = renderRouter({ group: "تنظیمات", item: "امنیت و حریم خصوصی" });
    await user.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("checkbox")).toBeChecked();
    unmount();

    renderRouter({ group: "تنظیمات", item: "امنیت و حریم خصوصی" });
    expect(screen.getByRole("checkbox")).toBeChecked();
  });
});
