
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";

import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    PieChart,
    Pie,
    Cell,
} from "recharts";

import {
    FiUsers,
    FiBriefcase,
    FiCalendar,
    FiLayers,
    FiSearch,
    FiRefreshCw,
    FiGrid,
    FiUser,
} from "react-icons/fi";

const MONTHS = Array.from({ length: 12 }, (_, i) =>
    new Date(2000, i, 1).toLocaleString("en", { month: "long" })
);

const STATUS_COLORS = {
    scheduled: "#2563eb",
    completed: "#16a34a",
    absent: "#dc2626",
    cancelled: "#94a3b8",
};

const STATUS_STYLES = {
    scheduled: "bg-blue-50 text-blue-700",
    completed: "bg-green-50 text-green-700",
    absent: "bg-red-50 text-red-700",
    cancelled: "bg-slate-100 text-slate-600",
};

const VIEWS = [
    { id: "company", label: "Company", icon: FiGrid },
    { id: "pod", label: "Pod", icon: FiUsers },
    { id: "brand", label: "Brand", icon: FiBriefcase },
    { id: "process", label: "Process", icon: FiLayers },
    { id: "employee", label: "Employee", icon: FiUser },
];

const panelStyle =
    "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";

const selectStyle =
    "rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500";

const getPodId = (entry) =>
    entry.podId ?? entry.pod_id ?? "";

const getEmployeeId = (entry) =>
    entry.employeeId ?? entry.employee_id ?? "";

const groupBy = (rows, field) => {
    const groups = {};

    rows.forEach((row) => {
        const name = row[field] || "Unknown";
        groups[name] = (groups[name] || 0) + 1;
    });

    return Object.entries(groups).map(([name, count]) => ({
        name,
        count,
    })).sort((a, b) => b.count - a.count);
};

const Distribution = ({ title, data, total, color }) => (
    <section className={panelStyle}>
        <div className="mb-5 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">{title}</h2>
            <span className="text-xs text-slate-500">
                {total} assignments
            </span>
        </div>

        {data.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
                No data available
            </p>
        ) : (
            <div className="space-y-4">
                {data.map((item) => {
                    const percentage = total
                        ? Math.round((item.count / total) * 100)
                        : 0;

                    return (
                        <div key={item.name}>
                            <div className="mb-2 flex justify-between text-sm">
                                <span className="font-medium text-slate-700">
                                    {item.name}
                                </span>
                                <span className="text-slate-500">
                                    {item.count} ({percentage}%)
                                </span>
                            </div>

                            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                <div
                                    className="h-full rounded-full"
                                    style={{
                                        width: `${percentage}%`,
                                        backgroundColor: color,
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        )}
    </section>
);

export const Dashboard = () => {
    const today = new Date();

    const [year, setYear] = useState(today.getFullYear());
    const [month, setMonth] = useState(today.getMonth() + 1);

    // Five-level roster view
    const [viewLevel, setViewLevel] = useState("company");
    const [selectedScope, setSelectedScope] = useState("All");

    const [search, setSearch] = useState("");

    const [roster, setRoster] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);

    // Fetch monthly roster
    useEffect(() => {
        let cancelled = false;

        const fetchRoster = async () => {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    year: String(year),
                    month: String(month),
                });

                const response = await apiRequest(
                    `/roster/dashboard?${params.toString()}`
                );

                if (!response.success) {
                    throw new Error(
                        response.message || "Failed to fetch roster"
                    );
                }

                if (!cancelled) {
                    setRoster(
                        Array.isArray(response.roster)
                            ? response.roster
                            : []
                    );
                }
            } catch (err) {
                if (!cancelled) {
                    setRoster([]);
                    setError(
                        err.message || "Unable to load dashboard"
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchRoster();

        return () => {
            cancelled = true;
        };
    }, [year, month, refresh]);

    // Create options for the selected organizational level.
    const scopeOptions = useMemo(() => {
        const unique = new Map();

        roster.forEach((entry) => {
            let id;
            let label;

            switch (viewLevel) {
                case "pod":
                    id = getPodId(entry);
                    label = entry.podName || `Pod ${id}`;
                    break;

                case "brand":
                    id = entry.brandName;
                    label = entry.brandName;
                    break;

                case "process":
                    id = entry.processName;
                    label = entry.processName;
                    break;

                case "employee":
                    id = getEmployeeId(entry);
                    label = entry.employeeName;
                    break;

                default:
                    return;
            }

            if (id !== "" && id !== null && id !== undefined) {
                unique.set(String(id), {
                    id: String(id),
                    label: label || String(id),
                });
            }
        });

        return Array.from(unique.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [roster, viewLevel]);

    // Reset selected scope when switching levels.
    useEffect(() => {
        setSelectedScope("All");
    }, [viewLevel]);

    // Reset invalid selection when monthly data changes.
    useEffect(() => {
        if (
            selectedScope !== "All" &&
            !scopeOptions.some(
                (option) => option.id === selectedScope
            )
        ) {
            setSelectedScope("All");
        }
    }, [scopeOptions, selectedScope]);

    // Filter roster according to selected organizational level.
    const filteredRoster = useMemo(() => {
        const query = search.trim().toLowerCase();

        return roster
            .filter((entry) => {
                let matchesScope = true;

                if (selectedScope !== "All") {
                    switch (viewLevel) {
                        case "pod":
                            matchesScope =
                                String(getPodId(entry)) === selectedScope;
                            break;

                        case "brand":
                            matchesScope =
                                String(entry.brandName) === selectedScope;
                            break;

                        case "process":
                            matchesScope =
                                String(entry.processName) === selectedScope;
                            break;

                        case "employee":
                            matchesScope =
                                String(getEmployeeId(entry)) === selectedScope;
                            break;

                        default:
                            matchesScope = true;
                    }
                }

                const matchesSearch = [
                    entry.employeeName,
                    entry.brandName,
                    entry.processName,
                    entry.podName,
                    entry.status,
                    entry.date,
                ].some((value) =>
                    String(value ?? "").toLowerCase().includes(query)
                );

                return matchesScope && matchesSearch;
            })
            .sort((a, b) =>
                String(b.date).slice(0, 10).localeCompare(
                    String(a.date).slice(0, 10)
                )
            );
    }, [roster, viewLevel, selectedScope, search]);

    // Calculate analytics for the current view.
    const analytics = useMemo(() => {
        const total = filteredRoster.length;

        const scheduled = filteredRoster.filter(
            (entry) =>
                entry.status?.toLowerCase() === "scheduled"
        ).length;

        const completed = filteredRoster.filter(
            (entry) =>
                entry.status?.toLowerCase() === "completed"
        ).length;

        const absent = filteredRoster.filter(
            (entry) =>
                entry.status?.toLowerCase() === "absent"
        ).length;

        const employees = new Set(
            filteredRoster
                .map(getEmployeeId)
                .filter((id) => id !== "" && id !== null)
        ).size;

        const brands = groupBy(filteredRoster, "brandName");
        const processes = groupBy(filteredRoster, "processName");
        const pods = groupBy(filteredRoster, "podName");

        const statuses = groupBy(
            filteredRoster.map((entry) => ({
                status: entry.status?.toLowerCase() || "unknown",
            })),
            "status"
        );

        const dateCounts = {};

        filteredRoster.forEach((entry) => {
            const date = String(entry.date || "").slice(0, 10);

            if (date) {
                dateCounts[date] = (dateCounts[date] || 0) + 1;
            }
        });

        const daysInMonth = new Date(year, month, 0).getDate();

        const daily = Array.from(
            { length: daysInMonth },
            (_, index) => {
                const day = index + 1;

                const date =
                    `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

                return {
                    day,
                    assignments: dateCounts[date] || 0,
                };
            }
        );

        return {
            total,
            scheduled,
            completed,
            absent,
            employees,
            brands,
            processes,
            pods,
            statuses,
            daily,
        };
    }, [filteredRoster, year, month]);

    const currentView = VIEWS.find(
        (view) => view.id === viewLevel
    );

    const selectedLabel =
        scopeOptions.find(
            (option) => option.id === selectedScope
        )?.label;

    const stats = [
        {
            title: "Total Assignments",
            value: analytics.total,
            icon: FiLayers,
            color: "bg-indigo-50 text-indigo-600",
        },
        {
            title: "Scheduled",
            value: analytics.scheduled,
            icon: FiCalendar,
            color: "bg-blue-50 text-blue-600",
        },
        {
            title: "Employees Assigned",
            value: analytics.employees,
            icon: FiUsers,
            color: "bg-emerald-50 text-emerald-600",
        },
        {
            title: "Brands with Assignments",
            value: analytics.brands.length,
            icon: FiBriefcase,
            color: "bg-amber-50 text-amber-600",
        },
    ];

    return (
        <div className="space-y-6">

            {/* HEADER */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">
                        Workforce Dashboard
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        View and analyse monthly workforce schedules
                    </p>
                </div>

                <button
                    onClick={() => setRefresh((value) => value + 1)}
                    disabled={loading}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                    <FiRefreshCw
                        className={loading ? "animate-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* FIVE LEVEL VIEWS */}
            <section className={panelStyle}>
                <h2 className="mb-4 font-semibold text-slate-800">
                    Roster View
                </h2>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    {VIEWS.map((view) => {
                        const Icon = view.icon;
                        const active = viewLevel === view.id;

                        return (
                            <button
                                key={view.id}
                                onClick={() => setViewLevel(view.id)}
                                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition ${
                                    active
                                        ? "border-blue-600 bg-blue-600 text-white"
                                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                }`}
                            >
                                <Icon size={17} />
                                {view.label}
                            </button>
                        );
                    })}
                </div>

                <div className="mt-4 flex flex-wrap items-end gap-4">
                    {viewLevel !== "company" && (
                        <div className="min-w-52">
                            <label className="mb-1.5 block text-xs font-medium text-slate-500">
                                Select {currentView?.label}
                            </label>

                            <select
                                value={selectedScope}
                                onChange={(e) =>
                                    setSelectedScope(e.target.value)
                                }
                                className={`${selectStyle} w-full`}
                            >
                                <option value="All">
                                    All {currentView?.label}s
                                </option>

                                {scopeOptions.map((option) => (
                                    <option
                                        key={option.id}
                                        value={option.id}
                                    >
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-500">
                            Month
                        </label>
                        <select
                            value={month}
                            onChange={(e) =>
                                setMonth(Number(e.target.value))
                            }
                            className={selectStyle}
                        >
                            {MONTHS.map((name, index) => (
                                <option key={name} value={index + 1}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-500">
                            Year
                        </label>
                        <select
                            value={year}
                            onChange={(e) =>
                                setYear(Number(e.target.value))
                            }
                            className={selectStyle}
                        >
                            {Array.from(
                                { length: 11 },
                                (_, index) =>
                                    today.getFullYear() - 5 + index
                            ).map((value) => (
                                <option key={value} value={value}>
                                    {value}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3">
                    <p className="text-sm text-slate-600">
                        <span className="font-semibold text-slate-800">
                            {currentView?.label} View:
                        </span>{" "}
                        {viewLevel === "company"
                            ? "Showing the entire company's roster."
                            : selectedScope === "All"
                                ? `Showing all ${currentView?.label.toLowerCase()}s.`
                                : `Showing roster for ${selectedLabel}.`}
                    </p>
                </div>
            </section>

            {/* ERROR */}
            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
                    <FiRefreshCw className="animate-spin" />
                    Loading roster data...
                </div>
            ) : (
                <>
                    {/* KPI CARDS */}
                    <section>
                        <h2 className="mb-4 font-semibold text-slate-800">
                            {currentView?.label} Overview
                        </h2>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            {stats.map((stat) => {
                                const Icon = stat.icon;

                                return (
                                    <div
                                        key={stat.title}
                                        className={panelStyle}
                                    >
                                        <div className="flex items-center justify-between">
                                            <p className="text-sm font-medium text-slate-500">
                                                {stat.title}
                                            </p>

                                            <div className={`rounded-lg p-3 ${stat.color}`}>
                                                <Icon size={20} />
                                            </div>
                                        </div>

                                        <h3 className="mt-4 text-3xl font-bold text-slate-800">
                                            {stat.value}
                                        </h3>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {/* ANALYTICS */}
                    <section>
                        <div className="mb-4">
                            <h2 className="font-semibold text-slate-800">
                                Roster Analytics
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                {MONTHS[month - 1]} {year} · {currentView?.label} View
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">

                            {/* DAILY TREND */}
                            <div className={panelStyle}>
                                <h3 className="font-semibold text-slate-800">
                                    Daily Assignment Trend
                                </h3>

                                <p className="mt-1 text-xs text-slate-500">
                                    All roster statuses
                                </p>

                                <div className="mt-5 h-64">
                                    {analytics.total === 0 ? (
                                        <p className="flex h-full items-center justify-center text-sm text-slate-400">
                                            No assignment data
                                        </p>
                                    ) : (
                                        <ResponsiveContainer
                                            width="100%"
                                            height="100%"
                                        >
                                            <AreaChart data={analytics.daily}>
                                                <defs>
                                                    <linearGradient
                                                        id="assignmentGradient"
                                                        x1="0"
                                                        y1="0"
                                                        x2="0"
                                                        y2="1"
                                                    >
                                                        <stop
                                                            offset="0%"
                                                            stopColor="#2563eb"
                                                            stopOpacity={0.25}
                                                        />
                                                        <stop
                                                            offset="100%"
                                                            stopColor="#2563eb"
                                                            stopOpacity={0.02}
                                                        />
                                                    </linearGradient>
                                                </defs>

                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    vertical={false}
                                                />
                                                <XAxis dataKey="day" />
                                                <YAxis allowDecimals={false} />
                                                <Tooltip />

                                                <Area
                                                    type="monotone"
                                                    dataKey="assignments"
                                                    stroke="#2563eb"
                                                    fill="url(#assignmentGradient)"
                                                    strokeWidth={2}
                                                />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>
                            </div>

                            {/* STATUS CHART */}
                            <div className={panelStyle}>
                                <h3 className="font-semibold text-slate-800">
                                    Assignment Status
                                </h3>

                                <div className="mt-4 h-64">
                                    {analytics.total === 0 ? (
                                        <p className="flex h-full items-center justify-center text-sm text-slate-400">
                                            No assignment data
                                        </p>
                                    ) : (
                                        <ResponsiveContainer
                                            width="100%"
                                            height="100%"
                                        >
                                            <PieChart>
                                                <Pie
                                                    data={analytics.statuses}
                                                    dataKey="count"
                                                    nameKey="name"
                                                    innerRadius={60}
                                                    outerRadius={90}
                                                    paddingAngle={3}
                                                    label
                                                >
                                                    {analytics.statuses.map((item) => (
                                                        <Cell
                                                            key={item.name}
                                                            fill={
                                                                STATUS_COLORS[item.name] ||
                                                                "#64748b"
                                                            }
                                                        />
                                                    ))}
                                                </Pie>
                                                <Tooltip />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>
                            </div>

                            <Distribution
                                title="Assignments by Brand"
                                data={analytics.brands}
                                total={analytics.total}
                                color="#2563eb"
                            />

                            <Distribution
                                title="Assignments by Process"
                                data={analytics.processes}
                                total={analytics.total}
                                color="#0d9488"
                            />

                            <Distribution
                                title="Assignments by Pod"
                                data={analytics.pods}
                                total={analytics.total}
                                color="#7c3aed"
                            />
                        </div>
                    </section>

                    {/* ROSTER TABLE */}
                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-5">
                            <div>
                                <h2 className="font-semibold text-slate-800">
                                    {currentView?.label} Roster Assignments
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    {filteredRoster.length} assignments found
                                </p>
                            </div>

                            <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
                                <FiSearch className="text-slate-400" />

                                <input
                                    type="text"
                                    placeholder="Search roster..."
                                    value={search}
                                    onChange={(e) =>
                                        setSearch(e.target.value)
                                    }
                                    className="w-36 text-sm outline-none"
                                />
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="px-5 py-4">Employee</th>
                                        <th className="px-5 py-4">Pod</th>
                                        <th className="px-5 py-4">Brand</th>
                                        <th className="px-5 py-4">Process</th>
                                        <th className="px-5 py-4">Date</th>
                                        <th className="px-5 py-4">Status</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredRoster.map((entry, index) => {
                                        const status =
                                            entry.status?.toLowerCase() ||
                                            "unknown";

                                        const statusStyle =
                                            STATUS_STYLES[status] ||
                                            "bg-slate-100 text-slate-600";

                                        return (
                                            <tr
                                                key={
                                                    entry.rosterEntryId ??
                                                    `${entry.employeeId}-${entry.date}-${index}`
                                                }
                                                className="border-t border-slate-100 hover:bg-slate-50"
                                            >
                                                <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-800">
                                                    {entry.employeeName || "-"}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {entry.podName || "-"}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {entry.brandName || "-"}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {entry.processName || "-"}
                                                </td>

                                                <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                                                    {String(entry.date || "").slice(0, 10)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${statusStyle}`}
                                                    >
                                                        {status}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>

                            {filteredRoster.length === 0 && (
                                <div className="p-10 text-center">
                                    <FiCalendar
                                        size={30}
                                        className="mx-auto mb-3 text-slate-300"
                                    />

                                    <p className="font-medium text-slate-700">
                                        No assignments found
                                    </p>

                                    <p className="mt-1 text-sm text-slate-400">
                                        Try changing your view, selection or search.
                                    </p>
                                </div>
                            )}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
};
