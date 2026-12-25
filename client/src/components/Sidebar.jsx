import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
    FiGrid,
    FiUsers,
    FiBriefcase,
    FiLayers,
    FiCalendar,
    FiAlertCircle,
    FiSettings,
    FiChevronLeft,
    FiChevronRight,
    FiSidebar,
} from "react-icons/fi";

const menuItems = [
    { name: "Dashboard", path: "/", icon: FiGrid },
    { name: "Employees", path: "/employees", icon: FiUsers },
    { name: "Brands", path: "/brands", icon: FiBriefcase },
    { name: "Processes", path: "/processes", icon: FiLayers },
    { name: "Roster", path: "/roster", icon: FiCalendar },
    { name: "Conflicts", path: "/conflicts", icon: FiAlertCircle },
];

const navClass = (collapsed) => ({ isActive }) =>
    `flex min-h-10 items-center rounded-lg text-sm font-medium
     transition-colors focus-visible:outline focus-visible:outline-2
     focus-visible:outline-blue-600
     ${collapsed ? "justify-center px-2" : "gap-3 px-3"}
     ${
         isActive
             ? "bg-blue-700 text-white shadow-sm"
             : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
     }`;

export const Sidebar = ({ conflictCount }) => {
    const [collapsed, setCollapsed] = useState(false);

    return (
        <aside
            aria-label="Workspace sidebar"
            className={`sticky top-0 flex h-screen shrink-0 flex-col
                border-r border-slate-200 bg-white text-slate-800
                ${collapsed ? "w-20" : "w-64"}`}
        >
            <div className="flex h-20 items-center justify-between gap-2 border-b border-slate-100 px-4">
                {!collapsed && (
                    <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white">
                            <FiCalendar size={19} />
                        </span>
                        <div>
                            <div className="text-base font-bold tracking-tight">
                                Smart<span className="text-blue-700">Roster</span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                                Workforce Management
                            </p>
                        </div>
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => setCollapsed((value) => !value)}
                    aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    aria-expanded={!collapsed}
                    title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    className="mx-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                >
                    {collapsed ? <FiSidebar size={19} /> : <FiChevronLeft size={18} />}
                </button>
            </div>

            <nav aria-label="Workspace" className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
                {!collapsed && (
                    <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                        Workspace
                    </p>
                )}

                {menuItems.map(({ name, path, icon: Icon }) => (
                    <NavLink
                        key={path}
                        to={path}
                        title={collapsed ? name : undefined}
                        aria-label={name}
                        className={navClass(collapsed)}
                    >
                        <Icon size={18} className="shrink-0" />
                        {!collapsed && <span>{name}</span>}
                        {!collapsed && name === "Conflicts" && conflictCount > 0 && (
                            <span className="ml-auto rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">
                                {conflictCount}
                            </span>
                        )}
                    </NavLink>
                ))}
            </nav>

            <div className="border-t border-slate-200 p-3">
                <NavLink
                    to="/settings"
                    title={collapsed ? "Settings" : undefined}
                    aria-label="Settings"
                    className={navClass(collapsed)}
                >
                    <FiSettings size={18} className="shrink-0" />
                    {!collapsed && <span>Settings</span>}
                </NavLink>

                {!collapsed && (
                    <div className="mt-3 rounded-lg bg-slate-100 px-3 py-2.5">
                        <p className="text-xs font-semibold">SmartRoster</p>
                        <p className="mt-1 text-xs text-slate-500">Version 1.0.0</p>
                    </div>
                )}
            </div>
        </aside>
    );
};