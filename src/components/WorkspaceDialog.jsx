import React, { useState } from "react";
import { ExternalLink, CheckCircle2 } from "lucide-react";
import { Modal, Button } from "./UI.jsx";
export function WorkspaceDialog({ workspace, onClose }) {
  const [site, setSite] = useState("");
  let url = "";
  try {
    const u = new URL(site);
    if (u.protocol === "https:" && !u.username && !u.password) {
      url = u.origin + "/esafe-reports";
    }
  } catch {}
  return (
    <Modal
      title={
        workspace.isLive ? "Connected to ERPNext 16" : "Connect your ERPNext 16"
      }
      subtitle={
        workspace.isLive
          ? "Your own account, your existing permissions."
          : "Run the report viewer on your ERPNext site using its existing login."
      }
      onClose={onClose}
    >
      <div className="dialog-body">
        {workspace.isLive ? (
          <>
            <div className="inline-note">
              <CheckCircle2 size={18} />
              <div>
                <strong>
                  {workspace.session?.fullName || "ERPNext account"}
                </strong>
                <p>
                  {workspace.session?.user} ·{" "}
                  {workspace.company || "Select a company"}
                </p>
              </div>
            </div>
            <p className="body-copy">
              Reports use submitted invoices, item allocations, sales-team
              contribution percentages and the payment ledger in company
              currency. Your private templates are saved in ERPNext and follow
              you across devices.
            </p>
            <p className="field-note">
              If your session expires or a permission is missing, the viewer
              stops and explains the problem. It never substitutes sample
              records.
            </p>
          </>
        ) : (
          <>
            <div className="inline-note">
              You are viewing sample data. The installable Frappe app is
              included in this project; install it on your ERPNext 16 bench to
              enable live reports.
            </div>
            <ol className="setup-steps">
              <li>
                Install the <strong>esafe_reports</strong> app using the
                included installation guide.
              </li>
              <li>Sign in to your ERPNext site with your usual account.</li>
              <li>
                Open <strong>/esafe-reports</strong>, choose your company and
                dates.
              </li>
            </ol>
            <label>
              Your ERPNext site URL
              <input
                type="url"
                placeholder="https://erp.your-company.com"
                value={site}
                onChange={(e) => setSite(e.target.value)}
              />
            </label>
            {site && !url && (
              <p className="error">
                Enter an HTTPS site URL without a username or password.
              </p>
            )}
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="button primary"
              >
                Open on your ERPNext site
                <ExternalLink size={15} />
              </a>
            )}
            <p className="field-note">
              No API keys are needed in the browser. Templates saved in this
              demo remain in this browser; live templates are private to your
              ERPNext account.
            </p>
          </>
        )}
      </div>
      <footer className="modal-footer">
        <Button variant="primary" onClick={onClose}>
          {workspace.isLive ? "Done" : "Continue with sample data"}
        </Button>
      </footer>
    </Modal>
  );
}
