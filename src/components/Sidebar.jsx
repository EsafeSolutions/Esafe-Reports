import React from "react";
import {
  LayoutGrid,
  Users,
  UserRound,
  Package,
  Truck,
  MapPin,
  Coins,
  Percent,
  Bookmark,
  Plus,
  CircleHelp,
  X,
  ArrowUpRight,
  Library,
} from "lucide-react";
import { reports } from "../data.js";
const icons = {
  users: Users,
  user: UserRound,
  box: Package,
  truck: Truck,
  map: MapPin,
  coins: Coins,
  percent: Percent,
};
export default function Sidebar({
  active,
  onNavigate,
  onCreate,
  onGuide,
  count,
  open,
  onClose,
  session,
  isLive,
}) {
  return (
    <>
      <div
        className={`sidebar-shade ${open ? "visible" : ""}`}
        onClick={onClose}
      />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("customer");
          }}
        >
          <span className="brand-mark">
            <LayoutGrid size={24} />
          </span>
          <span>
            ESAFE <b>Reports</b>
          </span>
        </a>
        <button
          className="mobile-close icon-button"
          aria-label="Close navigation"
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Reports">
          <button
            className={active === "overview" ? "nav-item active" : "nav-item"}
            onClick={() => onNavigate("overview")}
          >
            <LayoutGrid size={18} />
            Overview
          </button>
          <button
            className={`nav-item ${active === "outstanding" ? "active" : ""}`}
            onClick={() => onNavigate("outstanding")}
          >
            <Coins size={18} />
            Outstanding / A/R Aging
          </button>
          {reports.map((r) => {
            const Icon = icons[r.icon];
            return (
              <button
                key={r.id}
                className={`nav-item ${active === r.id ? "active" : ""}`}
                onClick={() => onNavigate(r.id)}
              >
                <Icon size={18} />
                {r.name}
              </button>
            );
          })}
        </nav>
        <button
          className={`nav-item ${active === "library" ? "active" : ""}`}
          onClick={() => onNavigate("library")}
        >
          <Library size={18} />
          ERPNext report library
        </button>
        <div className="nav-divider" />
        <div className="nav-label">YOUR REPORTS</div>
        <button
          className={`nav-item ${active === "templates" ? "active" : ""}`}
          onClick={() => onNavigate("templates")}
        >
          <Bookmark size={18} />
          Saved templates<span className="count">{count}</span>
        </button>
        <button className="nav-item" onClick={onCreate}>
          <Plus size={19} />
          Create a report
        </button>
        <div className="sidebar-bottom">
          <div className="connection-note">
            <span className="demo-dot" />
            <div>
              {isLive ? "ERPNext 16" : "Demo workspace"}
              <small>
                {isLive
                  ? "Connected · your permissions"
                  : "Sample data · not connected"}
              </small>
            </div>
          </div>
          <button className="nav-item" onClick={onGuide}>
            <CircleHelp size={18} />
            Help & guides
            <ArrowUpRight size={14} className="push" />
          </button>
          <div className="profile">
            <span className="avatar">{session?.fullName?.[0] || "E"}</span>
            <div>
              {session?.fullName || "ERPNext user"}
              <small>Report workspace</small>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
