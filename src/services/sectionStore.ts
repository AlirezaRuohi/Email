import { useSyncExternalStore } from "react";
import {
  ADDRESS_CONTACTS,
  ADDRESS_GROUPS,
  DEFAULT_PREFERENCES,
  INITIAL_ALIASES,
  INITIAL_APP_PASSWORDS,
  INITIAL_CALENDARS,
  INITIAL_DISTRIBUTION_LISTS,
  INITIAL_EVENTS,
  INITIAL_FILTERS,
  INITIAL_IDENTITIES,
  INITIAL_QUARANTINE,
  INITIAL_RESOURCES,
  INITIAL_SECURITY_EVENTS,
  INITIAL_SESSIONS,
  INITIAL_SIGNATURES,
  INITIAL_SPAM_POLICIES,
  INITIAL_TASKS,
  type AddressContact,
  type AddressGroup,
  type AliasItem,
  type AppPasswordItem,
  type CalendarEvent,
  type CalendarResource,
  type CalendarSource,
  type CustomFolderMeta,
  type DistributionList,
  type FilterItem,
  type GeneralPreferences,
  type IdentityItem,
  type QuarantineItem,
  type SecurityEvent,
  type SessionItem,
  type SignatureItem,
  type SpamPolicyItem,
  type TaskItem,
} from "../data/mockSections";

/**
 * Development data store for the sections (contacts, calendar, settings,
 * security, folders). It is the single source of truth for those pages so that
 * navigating between sub-pages does not drop what the user changed, and the
 * data survives a page refresh (localStorage).
 *
 * When the Mailcow-backed API exists, replace the read/write functions here
 * with fetch() calls against the same shapes; the pages only talk to this
 * module through the hooks below.
 */

export interface SectionData {
  contacts: AddressContact[];
  groups: AddressGroup[];
  distributionLists: DistributionList[];
  calendars: CalendarSource[];
  resources: CalendarResource[];
  events: CalendarEvent[];
  tasks: TaskItem[];
  identities: IdentityItem[];
  filters: FilterItem[];
  signatures: SignatureItem[];
  aliases: AliasItem[];
  sessions: SessionItem[];
  appPasswords: AppPasswordItem[];
  spamPolicies: SpamPolicyItem[];
  quarantine: QuarantineItem[];
  securityEvents: SecurityEvent[];
  preferences: GeneralPreferences;
  folderMeta: Record<string, CustomFolderMeta>;
  vacation: {
    enabled: boolean;
    message: string;
    start: string;
    end: string;
  };
  profile: {
    name: string;
    email: string;
    role: string;
    twoFactor: boolean;
    /** Development-only one-time code shown so the 2FA flow can be exercised. */
    pendingCode: string | null;
  };
}

const STORAGE_KEY = "ustmb.mail.sections.v1";

const seed = (): SectionData => ({
  contacts: ADDRESS_CONTACTS.map((c) => ({ ...c, groupIds: [...c.groupIds] })),
  groups: ADDRESS_GROUPS.map((g) => ({ ...g })),
  distributionLists: INITIAL_DISTRIBUTION_LISTS.map((d) => ({ ...d, members: [...d.members] })),
  calendars: INITIAL_CALENDARS.map((c) => ({ ...c })),
  resources: INITIAL_RESOURCES.map((r) => ({ ...r, features: [...r.features] })),
  events: INITIAL_EVENTS.map((e) => ({
    ...e,
    attendees: e.attendees ? [...e.attendees] : undefined,
  })),
  tasks: INITIAL_TASKS.map((t) => ({ ...t })),
  identities: INITIAL_IDENTITIES.map((i) => ({ ...i })),
  filters: INITIAL_FILTERS.map((f) => ({ ...f })),
  signatures: INITIAL_SIGNATURES.map((s) => ({ ...s })),
  aliases: INITIAL_ALIASES.map((a) => ({ ...a })),
  sessions: INITIAL_SESSIONS.map((s) => ({ ...s })),
  appPasswords: INITIAL_APP_PASSWORDS.map((a) => ({ ...a, protocols: [...a.protocols] })),
  spamPolicies: INITIAL_SPAM_POLICIES.map((p) => ({ ...p })),
  quarantine: INITIAL_QUARANTINE.map((q) => ({ ...q })),
  securityEvents: INITIAL_SECURITY_EVENTS.map((e) => ({ ...e })),
  preferences: { ...DEFAULT_PREFERENCES },
  folderMeta: {},
  vacation: {
    enabled: false,
    message:
      "با سلام؛ پیام شما دریافت شد. لطفاً پیام خود را در روزهای کاری ارسال کنید.",
    start: "",
    end: "",
  },
  profile: {
    name: "محمد حسینی",
    email: "m.hosseini@ustmb.ac.ir",
    role: "کارشناس آموزش",
    twoFactor: false,
    pendingCode: null,
  },
});

const readStored = (): SectionData => {
  const base = seed();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SectionData>;
    return {
      ...base,
      ...parsed,
      preferences: { ...base.preferences, ...(parsed.preferences ?? {}) },
      folderMeta: { ...base.folderMeta, ...(parsed.folderMeta ?? {}) },
      vacation: { ...base.vacation, ...(parsed.vacation ?? {}) },
      profile: { ...base.profile, ...(parsed.profile ?? {}) },
    };
  } catch {
    return base;
  }
};

let state: SectionData = readStored();
const listeners = new Set<() => void>();

const persist = () => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: keep the in-memory state for this session */
  }
};

const emit = () => {
  persist();
  listeners.forEach((listener) => listener());
};

export const sectionStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot(): SectionData {
    return state;
  },
  update(recipe: (draft: SectionData) => SectionData) {
    state = recipe(state);
    emit();
  },
  reset() {
    state = seed();
    emit();
  },
};

/** React binding: returns the whole section data and re-renders on change. */
export function useSectionData(): SectionData {
  return useSyncExternalStore(
    sectionStore.subscribe,
    sectionStore.getSnapshot,
    sectionStore.getSnapshot,
  );
}
