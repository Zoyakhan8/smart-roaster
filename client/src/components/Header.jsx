import { useLocation } from "react-router-dom";
import {
    FiBell,
    FiSearch,
    FiChevronDown,
} from "react-icons/fi";

const pageTitles = {
    "/dashboard": "Dashboard",
    "/employees": "Employees",
    "/brands": "Brands",
    "/processes": "Processes",
    "/roster": "Roster",
    "/conflicts": "Conflicts",
    "/settings": "Settings",
};

export const Header = ({
    search = "",
    onSearchChange,
    notificationCount = 0,
    onNotificationsClick,
    onProfileClick,
    userName = "Admin",
    userRole = "Administrator",
}) => {
    const { pathname } = useLocation();
    const title = pageTitles[pathname.replace(/\/$/, "")] || "SmartRoster";

    return (
        <header className="sticky top-0 z-20 flex min-h-16 min-w-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:px-6">
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                {title}
            </h1>

            <div className="ml-auto flex min-w-0 items-center gap-3 sm:gap-4">
                {onSearchChange && (
                    <label className="hidden min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-blue-500 md:flex">
                        <FiSearch
                            size={17}
                            className="shrink-0 text-slate-400"
                        />
                        <input
                            type="search"
                            aria-label="Search current page"
                            placeholder="Search..."
                            value={search}
                            onChange={(e) => onSearchChange(e.target.value)}
                            className="w-36 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400 lg:w-48"
                        />
                    </label>
                )}

                <button
                    type="button"
                    aria-label="Notifications"
                    title="Notifications"
                    disabled={!onNotificationsClick}
                    onClick={onNotificationsClick}
                    className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 enabled:hover:bg-slate-100 disabled:cursor-default"
                >
                    <FiBell size={20} />
                    {notificationCount > 0 && (
                        <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" />
                    )}
                </button>

                <div className="h-8 w-px bg-slate-200" />

                <button
                    type="button"
                    aria-label={`Profile: ${userName}`}
                    disabled={!onProfileClick}
                    onClick={onProfileClick}
                    className="flex items-center gap-2.5 rounded-lg text-left enabled:hover:bg-slate-50"
                >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                        {userName.trim().charAt(0).toUpperCase() || "A"}
                    </span>
                    <span className="hidden sm:block">
                        <span className="block text-sm font-semibold text-slate-800">
                            {userName}
                        </span>
                        <span className="block text-xs text-slate-500">
                            {userRole}
                        </span>
                    </span>
                    {onProfileClick && (
                        <FiChevronDown size={15} className="text-slate-400" />
                    )}
                </button>
            </div>
        </header>
    );
};