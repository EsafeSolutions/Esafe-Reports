import React, { useState } from "react";
import { ArrowRight, Settings2 } from "lucide-react";
import { Modal, Button } from "./UI.jsx";
import { normalizeCommissionSettings } from "../commissions.js";
import { money } from "../reportEngine.js";

export function CommissionSummary({ totals, currency, onSettings }) {
  return (
    <section className="commission-section">
      <header>
        <div>
          <h3>Three calculations. A clear breakdown.</h3>
          <p>
            Invoice commission follows invoice dates. Collection commission
            follows receipt dates, including older invoices.
          </p>
        </div>
        <Button icon={Settings2} onClick={onSettings}>
          Rates & targets
        </Button>
      </header>
      <div className="commission-totals">
        {[
          ["Invoice commission", "invoiceCommission"],
          ["Collection commission", "collectionCommission"],
          ["Target achievement bonus", "targetBonus"],
        ].map(([label, key]) => (
          <div key={key}>
            <small>{label}</small>
            <strong>
              {currency} {money(totals[key] || 0)}
            </strong>
          </div>
        ))}
      </div>
    </section>
  );
}
export function CommissionSettingsDialog({
  config,
  salespeople,
  currency,
  onApply,
  onClose,
}) {
  const [settings, setSettings] = useState(() =>
    normalizeCommissionSettings(config.commissionSettings),
  );
  const update = (key, value) => setSettings((s) => ({ ...s, [key]: value }));
  const updatePerson = (name, key, value) =>
    setSettings((s) => ({
      ...s,
      perPerson: {
        ...s.perPerson,
        [name]: { ...s.perPerson[name], [key]: value },
      },
    }));
  return (
    <Modal
      title="Commission rates & targets"
      subtitle="Choose defaults, then set a separate plan for each salesperson."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onApply(normalizeCommissionSettings(settings));
        }}
      >
        <div className="dialog-body">
          <div className="form-grid">
            <label>
              Invoice commission (%)
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={settings.invoiceRate}
                onChange={(e) => update("invoiceRate", e.target.value)}
                required
              />
            </label>
            <label>
              Collection commission (%)
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={settings.collectionRate}
                onChange={(e) => update("collectionRate", e.target.value)}
                required
              />
            </label>
            <label>
              Default sales target ({currency})
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.target}
                onChange={(e) => update("target", e.target.value)}
                required
              />
            </label>
            <label>
              Target bonus method
              <select
                aria-label="Target bonus method"
                value={settings.targetMode}
                onChange={(e) => update("targetMode", e.target.value)}
              >
                <option value="all">
                  % of all sales when target is reached
                </option>
                <option value="excess">% of sales above target only</option>
                <option value="fixed">
                  Fixed amount when target is reached
                </option>
              </select>
            </label>
            <label>
              {settings.targetMode === "fixed"
                ? `Default fixed bonus (${currency})`
                : "Default target bonus (%)"}
              <input
                type="number"
                min="0"
                max={settings.targetMode === "fixed" ? undefined : 100}
                step="0.01"
                value={
                  settings.targetMode === "fixed"
                    ? settings.fixedBonus
                    : settings.bonusRate
                }
                onChange={(e) =>
                  update(
                    settings.targetMode === "fixed"
                      ? "fixedBonus"
                      : "bonusRate",
                    e.target.value,
                  )
                }
                required
              />
            </label>
          </div>
          <div className="inline-note">
            Targets apply to the selected date range. A target of zero disables
            its bonus. Collections commission uses the net-of-tax proportion of
            allocated receipts. These are planning calculations, not payments or
            payroll entries.
          </div>
          <h3>Each salesperson’s plan</h3>
          <p className="field-note">
            Blank fields use the defaults above. Save the report as a template
            to keep these rates and targets.
          </p>
          <div className="person-plans">
            {salespeople.map((name) => {
              const current = settings.perPerson[name] || {};
              return (
                <fieldset key={name}>
                  <legend>{name}</legend>
                  <div className="person-plan-grid">
                    {[
                      ["invoiceRate", "Invoice %"],
                      ["collectionRate", "Collection %"],
                      ["target", `Target (${currency})`],
                      [
                        settings.targetMode === "fixed"
                          ? "fixedBonus"
                          : "bonusRate",
                        settings.targetMode === "fixed"
                          ? "Fixed bonus"
                          : "Bonus %",
                      ],
                    ].map(([key, label]) => (
                      <label key={key}>
                        {label}
                        <input
                          aria-label={`${name} ${label}`}
                          type="number"
                          min="0"
                          max={key.endsWith("Rate") ? 100 : undefined}
                          step="0.01"
                          placeholder={String(settings[key])}
                          value={current[key] ?? ""}
                          onChange={(e) =>
                            updatePerson(name, key, e.target.value)
                          }
                        />
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
            {!salespeople.length && (
              <p className="field-note">
                Salespeople will appear after you choose a period with sales.
              </p>
            )}
          </div>
        </div>
        <footer className="modal-footer">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Apply rates & targets
            <ArrowRight size={15} />
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
