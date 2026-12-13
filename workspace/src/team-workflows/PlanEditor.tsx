import { methods, type TeamPlan } from "./plan";

export function PlanEditor({
  value,
  update,
}: {
  value: TeamPlan;
  update: (plan: TeamPlan) => void;
}) {
  const check = value.check;
  function edit(patch: Partial<TeamPlan["check"]>) {
    update({ ...value, check: { ...check, ...patch } });
  }
  const option = (
    key: "tradeoff" | "other" | "otherTradeoff",
    title: string,
  ) => (
    <label className="context-field">
      {title}
      <textarea
        rows={2}
        value={value[key]}
        maxLength={4000}
        onChange={(event) => update({ ...value, [key]: event.target.value })}
      />
    </label>
  );
  return (
    <section className="brief-section">
      <h2>Options and acceptance check</h2>
      {option("tradeoff", "Proposed change tradeoff")}
      <div className="context-grid">
        {option("other", "Second option")}
        {option("otherTradeoff", "Second option tradeoff")}
      </div>
      <label className="context-field">
        What will you measure?
        <input
          value={check.statement}
          maxLength={200}
          onChange={(e) => edit({ statement: e.target.value })}
        />
      </label>
      <div className="context-grid">
        <label className="context-field">
          Limit
          <select
            value={check.operator}
            onChange={(e) => edit({ operator: e.target.value as "<=" | ">=" })}
          >
            <option value="<=">At most ≤</option>
            <option value=">=">At least ≥</option>
          </select>
        </label>
        <label className="context-field">
          Planned target
          <input
            type="number"
            step="any"
            defaultValue={check.target ?? ""}
            onChange={(e) =>
              edit({
                target: Number.isFinite(e.target.valueAsNumber)
                  ? e.target.valueAsNumber
                  : null,
              })
            }
          />
        </label>
        <label className="context-field">
          Unit
          <input
            value={check.unit}
            maxLength={80}
            onChange={(e) => edit({ unit: e.target.value })}
          />
        </label>
        <label className="context-field">
          Required method
          <select
            value={check.verification}
            onChange={(e) =>
              edit({
                verification: e.target.value as typeof check.verification,
              })
            }
          >
            {methods.map((method) => (
              <option key={method}>{method}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="context-field">
        Check conditions
        <textarea
          rows={3}
          value={check.conditions}
          maxLength={4000}
          onChange={(e) => edit({ conditions: e.target.value })}
        />
      </label>
      <label className="context-field">
        Evidence to collect
        <input
          value={value.document}
          maxLength={200}
          onChange={(e) => update({ ...value, document: e.target.value })}
        />
      </label>
      <p className="section-description">
        This sets the test plan. Results and reviewer decisions are recorded
        separately in Changes.
      </p>
    </section>
  );
}
