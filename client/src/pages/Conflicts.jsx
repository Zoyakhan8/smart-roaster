
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import {
    FiAlertTriangle,
    FiRefreshCw,
    FiSearch,
    FiFilter,
} from "react-icons/fi";

const panel = "rounded-xl border border-slate-200 bg-white shadow-sm";

const control =
    "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500";

function statusStyle(status) {
    switch (String(status || "").toLowerCase()) {
        case "resolved":
        case "closed":
            return "bg-emerald-50 text-emerald-700";
        case "ignored":
            return "bg-slate-100 text-slate-600";
        default:
            return "bg-red-50 text-red-700";
    }
}

function conflictLabel(type) {
    const labels = {
        insufficient_staff: "Insufficient Staff",
        coverage_gap: "Coverage Gap",
        employee_unavailable: "Employee Unavailable",
        overlapping_assignment: "Overlapping Assignment",
    };

    return labels[type] ||
        String(type || "Unknown").replaceAll("_", " ");
}

export const Conflicts = () => {
    const [conflicts, setConflicts] = useState([]);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        let cancelled = false;

        const loadConflicts = async () => {
            try {
                setLoading(true);
                setError("");

                const data = await apiRequest("/roster/conflicts");

                if (!cancelled) {
                    setConflicts(
                        Array.isArray(data.conflicts)
                            ? data.conflicts
                            : []
                    );
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err.message || "Unable to load conflicts."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadConflicts();

        return () => {
            cancelled = true;
        };
    }, [refresh]);

    const summary = useMemo(() => {
        const open = conflicts.filter(
            (c) => String(c.status).toLowerCase() === "open"
        ).length;

        const resolved = conflicts.filter(
            (c) => String(c.status).toLowerCase() === "resolved"
        ).length;

        const ignored = conflicts.filter(
            (c) => String(c.status).toLowerCase() === "ignored"
        ).length;

        const closed = conflicts.filter(
            (c) => String(c.status).toLowerCase() === "closed"
        ).length;

        return {
            total: conflicts.length,
            open,
            resolved,
            ignored,
            closed,
        };
    }, [conflicts]);

    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();

        return conflicts.filter((c) => {
            const matchesStatus =
                status === "all" ||
                String(c.status).toLowerCase() === status;

            const matchesSearch =
                !query ||
                [
                    c.conflictId,
                    c.conflictType,
                    c.description,
                    c.date,
                    c.status,
                    c.brand,
                    c.brandName,
                    c.process,
                    c.processName,
                ].some((value) =>
                    String(value ?? "")
                        .toLowerCase()
                        .includes(query)
                );

            return matchesStatus && matchesSearch;
        });
    }, [conflicts, search, status]);

    const formatDate = (value) => {
        if (!value) return "—";

        const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);

        return Number.isNaN(date.getTime())
            ? value
            : date.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            });
    };

    return (
        <div className="min-w-0 space-y-5 text-slate-800">

            {/* Page header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">
                        Roster Conflicts
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        Review staffing gaps and scheduling issues.
                    </p>
                </div>

                <button
                    onClick={() => setRefresh((n) => n + 1)}
                    disabled={loading}
                    className={`${control} flex items-center gap-2`}
                >
                    <FiRefreshCw
                        className={loading ? "animate-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* Summary cards */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

                <div className={`${panel} p-4`}>
                    <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-500">
                            Total Conflicts
                        </p>
                        <FiAlertTriangle className="text-slate-400" />
                    </div>

                    <p className="mt-3 text-2xl font-bold">
                        {summary.total}
                    </p>
                </div>

                <div className={`${panel} p-4`}>
                    <p className="text-sm text-slate-500">
                        Open
                    </p>

                    <p className="mt-3 text-2xl font-bold text-red-600">
                        {summary.open}
                    </p>
                </div>

                <div className={`${panel} p-4`}>
                    <p className="text-sm text-slate-500">
                        Resolved
                    </p>

                    <p className="mt-3 text-2xl font-bold text-emerald-600">
                        {summary.resolved}
                    </p>
                </div>

                <div className={`${panel} p-4`}>
                    <p className="text-sm text-slate-500">
                        Ignored / Closed
                    </p>

                    <p className="mt-3 text-2xl font-bold text-slate-600">
                        {summary.ignored + summary.closed}
                    </p>
                </div>
            </div>

            {/* Filters */}
            <div className={`${panel} flex flex-wrap items-center gap-3 p-4`}>
                <div className="relative min-w-52 flex-1">
                    <FiSearch className="absolute left-3 top-3 text-slate-400" />

                    <input
                        type="text"
                        placeholder="Search conflicts..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${control} w-full pl-9`}
                    />
                </div>

                <div className="flex items-center gap-2">
                    <FiFilter className="text-slate-400" />

                    <select
                        className={control}
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                    >
                        <option value="all">All statuses</option>
                        <option value="open">Open</option>
                        <option value="resolved">Resolved</option>
                        <option value="ignored">Ignored</option>
                        <option value="closed">Closed</option>
                    </select>
                </div>
            </div>

            {/* Conflict list */}
            <div className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4">
                    <h2 className="font-semibold">
                        Conflict Records
                    </h2>

                    <span className="text-xs text-slate-500">
                        {filtered.length} records
                    </span>
                </div>

                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                        Loading conflicts...
                    </div>
                ) : error ? (
                    <div className="p-6 text-sm text-red-700">
                        {error}

                        <button
                            className="ml-2 underline"
                            onClick={() => setRefresh((n) => n + 1)}
                        >
                            Retry
                        </button>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="p-10 text-center">
                        <FiAlertTriangle className="mx-auto text-3xl text-slate-300" />

                        <p className="mt-3 font-medium text-slate-700">
                            No conflicts found
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                            Try changing your search or status filter.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">ID</th>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Conflict Type</th>
                                    <th className="px-4 py-3">Description</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filtered.map((conflict, index) => (
                                    <tr
                                        key={conflict.conflictId ?? conflict.id ?? index}
                                        className="border-t border-slate-100 hover:bg-slate-50"
                                    >
                                        <td className="whitespace-nowrap px-4 py-4 font-medium">
                                            #{conflict.conflictId ?? conflict.id ?? "—"}
                                        </td>

                                        <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                                            {formatDate(conflict.date)}
                                        </td>

                                        <td className="px-4 py-4">
                                            <span className="font-medium capitalize">
                                                {conflictLabel(conflict.conflictType)}
                                            </span>
                                        </td>

                                        <td className="min-w-64 px-4 py-4 text-slate-600">
                                            {conflict.description || "No description provided."}
                                        </td>

                                        <td className="whitespace-nowrap px-4 py-4">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusStyle(conflict.status)}`}>
                                                {conflict.status || "Unknown"}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};
