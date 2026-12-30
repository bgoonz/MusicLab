import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ButtonLink } from "../ui";
import { classes } from "../app/interaction/classes";
import { GROUPS, type GroupId } from "./home";
import styles from "./AdminPage.module.css";

const c = classes(styles);

// Also routes old bookmarks such as /admin#flags to their new group.
const sections = {
  home: {
    attention: "Needs attention",
    numbers: "Last 7 days",
    "welcome-email": "Welcome email",
    recent: "Recent actions",
    changes: "Change log",
  },
  people: {
    find: "Find an account",
    users: "Accounts",
    moderation: "Moderation",
    admins: "Admins",
  },
  money: {
    limits: "AI keys and limits",
    payments: "Payments and credit",
    refunds: "Refund requests",
    disputes: "Card disputes",
    purchases: "Purchases",
    shortfalls: "Credit shortfalls",
    grants: "Credit given",
    rewards: "Feedback rewards",
  },
  messages: {
    announcements: "Announcement",
    flags: "Feature flags",
    templates: "Templates",
  },
  growth: {
    usage: "Usage",
    analytics: "Analytics",
    "search-engines": "Search engines",
    advertising: "Advertising",
  },
  system: {
    services: "Dashboards",
    health: "Deployment health",
    setup: "Setup",
    "build-usage": "Build usage",
    log: "Admin actions",
    chat: "Ask AI",
    models: "Model comparison",
    prompts: "Prompt comparison",
    sounds: "Sound review",
  },
  docs: {},
} as const satisfies Record<GroupId, Record<string, string>>;

export const sectionGroup = (id: string) =>
  GROUPS.find((g) => Object.hasOwn(sections[g.id], id))?.id;

export function AdminNav({
  group,
  account,
  preview,
}: {
  group: GroupId;
  account?: boolean;
  preview?: (group: GroupId) => void;
}) {
  const nav = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const { hash, key, search } = useLocation();
  const choices: Record<string, string> = account
    ? sections.docs
    : sections[group];
  // Worker-only sections can be absent. Offer only destinations on this page.
  const [available, setAvailable] = useState<string[]>([]);
  useEffect(() => {
    const main = nav.current?.closest("main");
    if (!main) return;
    const update = () => {
      const ids = Object.keys(choices).filter((id) =>
        document.getElementById(id),
      );
      setAvailable((previous) =>
        previous.join() === ids.join() ? previous : ids,
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(main);
    return () => observer.disconnect();
  }, [choices]);
  useEffect(() => {
    const id = hash.slice(1);
    const main = nav.current?.closest("main");
    if (!main || !Object.hasOwn(choices, id)) return;

    // A report or grid above the destination can grow as data arrives. Keep
    // the section in view until the first interaction, then leave scrolling alone.
    let focused = false;
    const observer = new ResizeObserver(() => {
      const target =
        document.getElementById(id) ??
        (group === "money" &&
        ["refunds", "disputes", "purchases", "shortfalls", "grants"].includes(
          id,
        )
          ? document.getElementById("payments")
          : null);
      if (!target) return;
      target.scrollIntoView({ block: "start" });
      if (!focused) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
        focused = true;
      }
    });
    observer.observe(main);
    const events = new AbortController();
    const stop = () => {
      observer.disconnect();
      events.abort();
    };
    for (const event of ["pointerdown", "wheel", "keydown", "touchstart"])
      window.addEventListener(event, stop, {
        signal: events.signal,
        passive: true,
      });
    return stop;
  }, [choices, group, hash, key]);

  return (
    <nav ref={nav} className={c("admin-groups")} aria-label="Admin sections">
      {GROUPS.map((g) => (
        <Link
          key={g.id}
          to={
            preview
              ? { search, hash: "" }
              : g.id === "home"
                ? "/admin"
                : `/admin/${g.id}`
          }
          onClick={() => preview?.(g.id)}
          aria-current={g.id === group ? "page" : undefined}
        >
          {g.label}
        </Link>
      ))}
      {available.length > 0 && (
        <select
          className={c("jump")}
          aria-label="Jump to section"
          value=""
          onChange={(e) => navigate({ search, hash: e.target.value })}
        >
          <option disabled value="">
            Jump
          </option>
          {available.map((id) => (
            <option key={id} value={id}>
              {choices[id]}
            </option>
          ))}
        </select>
      )}
    </nav>
  );
}

export function AdminShortcuts() {
  return (
    <>
      <ButtonLink size="sm" to="/admin/people#find">
        Find account
      </ButtonLink>
      <ButtonLink size="sm" to="/admin/system#services">
        Dashboards
      </ButtonLink>
      <ButtonLink size="sm" to="/admin/system#chat">
        Ask AI
      </ButtonLink>
    </>
  );
}
