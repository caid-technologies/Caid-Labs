"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bot,
  Building2,
  Car,
  ChevronRight,
  Factory,
  Plane,
  Search,
  Shapes,
} from "lucide-react";
import type { Brief } from "../domain";
import { featured } from "./featured";
import { checkLabel, priorityLabels, sectors, type TeamWorkflow } from "./plan";
import { prepareTeamBrief } from "./prepare";
import styles from "./library.module.css";

const icons = [Factory, Shapes, Bot, Building2, Car, Plane];

export default function Library({
  demo,
  disabled,
  onOpen,
}: {
  demo: boolean;
  disabled: boolean;
  onOpen: (brief: Brief) => void;
}) {
  const [all, setAll] = useState(featured);
  const [failed, setFailed] = useState(false);
  const [sector, setSector] = useState<TeamWorkflow["sector"]>("Manufacturing");
  const [selected, setSelected] = useState(featured[0].part);
  const [filter, setFilter] = useState("");
  useEffect(() => {
    if (demo) return;
    let live = true;
    import("./local")
      .then(({ additional }) => {
        if (live)
          setAll(
            [...featured, ...additional].sort(
              (a, b) => a.priority - b.priority,
            ),
          );
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [demo]);
  const query = filter.trim().toLowerCase();
  const choices = all.filter(
    (w) =>
      demo ||
      (query
        ? [
            w.sector,
            w.subcategory,
            w.title,
            w.part,
            w.owner,
            w.document,
            w.check.statement,
            ...w.team,
          ]
            .join(" ")
            .toLowerCase()
            .includes(query)
        : w.sector === sector),
  );
  const active = choices.find((w) => w.part === selected) ?? choices[0];
  const open = (example: boolean) => onOpen(prepareTeamBrief(active, example));
  return (
    <section className={styles.library} aria-label="Team workflows">
      <div className={styles.top}>
        <h2>Team workflows</h2>
        {demo ? (
          <span>3 examples</span>
        ) : (
          <label className={styles.search}>
            <Search size={15} />
            <input
              type="search"
              placeholder="Find a part or role"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setSelected("");
              }}
              aria-label="Find a workflow"
            />
          </label>
        )}
      </div>
      {failed && (
        <p role="alert">
          Only three examples loaded. Reload to open the full library.
        </p>
      )}
      {!demo && (
        <>
          <div role="group" aria-label="Industry" className={styles.tabs}>
            {sectors.map((s, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={s}
                  type="button"
                  disabled={!all.some((w) => w.sector === s)}
                  aria-pressed={!query && sector === s}
                  onClick={() => {
                    setSector(s);
                    setFilter("");
                    setSelected("");
                  }}
                >
                  <Icon size={15} aria-hidden />
                  {s}
                </button>
              );
            })}
          </div>
          {query && (
            <div role="status" className={styles.found}>
              {choices.length} of {all.length} workflows across all industries
              <button
                type="button"
                onClick={() => {
                  setFilter("");
                  setSelected("");
                }}
              >
                Clear search
              </button>
            </div>
          )}
        </>
      )}
      {active ? (
        <div className={styles.body}>
          <div className={styles.list} role="group" aria-label="Subcategory">
            {choices.map((w) => (
              <button
                key={w.part}
                type="button"
                aria-pressed={active === w}
                onClick={() => setSelected(w.part)}
              >
                <span>
                  {w.subcategory}
                  <small>
                    {demo || query ? w.sector : priorityLabels[w.priority - 1]}
                  </small>
                </span>
                <ChevronRight size={16} aria-hidden />
              </button>
            ))}
          </div>
          <article className={styles.detail} aria-label="Workflow details">
            <div className={styles.meta}>
              {active.sector} / {active.subcategory}
            </div>
            <h3>{active.title}</h3>
            <p>{active.baseline}</p>
            <dl>
              <div>
                <dt>Owner</dt>
                <dd>{active.owner}</dd>
              </div>
              <div>
                <dt>Bring</dt>
                <dd>{active.document}</dd>
              </div>
              <div>
                <dt>Example check</dt>
                <dd>
                  {checkLabel(active.check)} · {active.check.verification}
                </dd>
              </div>
            </dl>
            <details key={active.part}>
              <summary>Compare options and team handoffs</summary>
              <p>
                <b>Option A</b> · {active.proposal} {active.tradeoff}
              </p>
              <p>
                <b>Option B</b> · {active.other} {active.otherTradeoff}
              </p>
              <ol>
                {active.team.map((role) => (
                  <li key={role}>{role}</li>
                ))}
              </ol>
              <p>{active.check.conditions}</p>
              {!demo && (
                <p>
                  <b>Why this priority</b> · {active.reason}
                </p>
              )}
              <a href={active.reference.url} target="_blank" rel="noreferrer">
                {active.reference.label} <ArrowUpRight size={13} />
              </a>
            </details>
            <div className={styles.actions}>
              <button
                type="button"
                className="primary-button"
                disabled={disabled}
                onClick={() => open(true)}
              >
                Open example
              </button>
              {!demo && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={disabled}
                  onClick={() => open(false)}
                >
                  Use my own data
                </button>
              )}
            </div>
            <small>
              {demo
                ? "Explore a fictional change and export it from this browser."
                : "Examples use fictional values. Your own review starts with a blank target and no sample files."}
            </small>
          </article>
        </div>
      ) : (
        <p>Try a part name such as grippers or a role such as metrology.</p>
      )}
    </section>
  );
}
