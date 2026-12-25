
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import {
    FiChevronLeft,
    FiChevronRight,
    FiDownload,
    FiRefreshCw,
    FiSearch,
    FiLock,
    FiUnlock,
    FiCheckCircle,
    FiPlus,
    FiEdit2,
    FiX,
} from "react-icons/fi";

const control =
    "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500";

const panel = "rounded-xl border border-slate-200 bg-white shadow-sm";

const dateKey = (value) => String(value ?? "").slice(0, 10);
const pad = (value) => String(value).padStart(2, "0");

const unique = (rows, field) =>
    [...new Set(rows.map((row) => row[field]).filter(Boolean))].sort();

function processCode(name) {
    if (!name) return "—";
    if (name.toLowerCase() === "customer support") return "CS";

    return name.trim().split(/\s+/)
        .map((word) => word[0])
        .join("")
        .toUpperCase();
}

function statusStyle(status) {
    switch (String(status).toLowerCase()) {
        case "conflict":
        case "absent":
            return "bg-red-50 text-red-700";
        case "cancelled":
            return "bg-slate-100 text-slate-600";
        default:
            return "bg-emerald-50 text-emerald-700";
    }
}

function escapeCSV(value) {
    const text = String(value ?? "");
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
}

export const MonthlyRoster = () => {
    const [period, setPeriod] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });

    const [roster, setRoster] = useState([]);
    const [pod, setPod] = useState("");
    const [brand, setBrand] = useState("");
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState(null);

    const [refresh, setRefresh] = useState(0);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [publishing, setPublishing] = useState(false);

    const [monthStatus, setMonthStatus] = useState(null);
    const [statusLoading, setStatusLoading] = useState(true);
    const [statusError, setStatusError] = useState("");

    const [error, setError] = useState("");
    const [generateMessage, setGenerateMessage] = useState("");
    const [generateError, setGenerateError] = useState("");
    const [publishMessage, setPublishMessage] = useState("");
    const [publishError, setPublishError] = useState("");

    // Manual assignment state.
    const [editorOpen, setEditorOpen] = useState(false);
    const [editorMode, setEditorMode] = useState("add");
    const [editingEntry, setEditingEntry] = useState(null);

    const [manualDate, setManualDate] = useState("");
    const [manualBrandProcess, setManualBrandProcess] = useState("");
    const [manualEmployee, setManualEmployee] = useState("");

    const [manualOptions, setManualOptions] = useState([]);
    const [optionsLoading, setOptionsLoading] = useState(false);
    const [manualSaving, setManualSaving] = useState(false);
    const [manualError, setManualError] = useState("");
    const [manualMessage, setManualMessage] = useState("");

    const year = period.getFullYear();
    const month = period.getMonth() + 1;

    const monthLabel = period.toLocaleDateString("en", {
        month: "long",
        year: "numeric",
    });

    const isPublished = monthStatus === "published";

    const canModify =
        monthStatus === "draft" &&
        !statusLoading &&
        !statusError;

    // Load roster and publication status.
    useEffect(() => {
        let cancelled = false;

        setLoading(true);
        setStatusLoading(true);
        setError("");
        setStatusError("");
        setMonthStatus(null);
        setSelected(null);

        async function load() {
            const [rosterResult, statusResult] = await Promise.allSettled([
                apiRequest(`/roster/dashboard?month=${month}&year=${year}`),
                apiRequest(`/roster/month-status?year=${year}&month=${month}`),
            ]);

            if (cancelled) return;

            if (rosterResult.status === "fulfilled") {
                setRoster(
                    Array.isArray(rosterResult.value.roster)
                        ? rosterResult.value.roster
                        : []
                );
                setPod("");
                setBrand("");
            } else {
                setRoster([]);
                setError(
                    rosterResult.reason?.message ||
                    "Unable to load roster."
                );
            }

            if (statusResult.status === "fulfilled") {
                const data = statusResult.value;
                const status =
                    data.status ??
                    data.monthRoster?.status ??
                    data.month?.status;

                if (status === "draft" || status === "published") {
                    setMonthStatus(status);
                } else {
                    setStatusError("Invalid monthly roster status.");
                }
            } else {
                setStatusError(
                    statusResult.reason?.message ||
                    "Unable to verify publication status."
                );
            }

            setLoading(false);
            setStatusLoading(false);
        }

        load();

        return () => {
            cancelled = true;
        };
    }, [month, year, refresh]);

    useEffect(() => {
        let cancelled = false;

        if (!editorOpen || !manualDate) {
            setManualOptions([]);
            return;
        }

        const loadOptions = async () => {
            try {
                setOptionsLoading(true);
                setManualError("");

                const params = new URLSearchParams({
                    date: manualDate,
                });

                // Reassignment only needs options for the existing process.
                if (editorMode === "reassign" && editingEntry) {
                    params.set(
                        "brandProcessId",
                        String(editingEntry.brandProcessId)
                    );
                    params.set(
                        "excludeEntryId",
                        String(editingEntry.rosterEntryId)
                    );
                }

                // Add mode fetches ALL operating brand-process combinations.
                const data = await apiRequest(
                    `/roster/manual-options?${params.toString()}`
                );

                if (!cancelled) {
                    setManualOptions(
                        Array.isArray(data.options) ? data.options : []
                    );
                }
            } catch (error) {
                if (!cancelled) {
                    setManualOptions([]);
                    setManualError(
                        error.message || "Failed to load available processes."
                    );
                }
            } finally {
                if (!cancelled) {
                    setOptionsLoading(false);
                }
            }
        };

        loadOptions();

        return () => {
            cancelled = true;
        };
    }, [editorOpen, manualDate, editorMode, editingEntry]);

    const selectedOption = manualOptions.find(
        (option) =>
            String(option.brandProcessId) === String(manualBrandProcess)
    );

    const eligibleEmployees = selectedOption?.employees ?? [];

    const openAddAssignment = (date = "") => {
        if (!canModify) return;

        setEditorMode("add");
        setEditingEntry(null);
        setManualDate(date);
        setManualBrandProcess("");
        setManualEmployee("");
        setManualOptions([]);
        setManualError("");
        setManualMessage("");
        setEditorOpen(true);
    };

    const openReassign = (entry) => {
        if (!canModify || !entry.rosterEntryId) return;

        setEditorMode("reassign");
        setEditingEntry(entry);
        setManualDate(dateKey(entry.date));
        setManualBrandProcess(String(entry.brandProcessId));
        setManualEmployee("");
        setManualOptions([]);
        setManualError("");
        setManualMessage("");
        setEditorOpen(true);
    };

    const closeEditor = () => {
        if (manualSaving) return;

        setEditorOpen(false);
        setEditingEntry(null);
        setManualOptions([]);
        setManualError("");
    };

    const saveManualAssignment = async (event) => {
        event.preventDefault();

        if (!canModify || manualSaving) return;

        if (!manualDate || !manualBrandProcess || !manualEmployee) {
            setManualError("Select a date, process and employee.");
            return;
        }

        try {
            setManualSaving(true);
            setManualError("");
            setManualMessage("");

            let data;

            if (editorMode === "add") {
                data = await apiRequest("/roster/entries", {
                    method: "POST",
                    body: JSON.stringify({
                        date: manualDate,
                        brandProcessId: Number(manualBrandProcess),
                        employeeId: Number(manualEmployee),
                    }),
                });
            } else {
                data = await apiRequest(
                    `/roster/entries/${editingEntry.rosterEntryId}/employee`,
                    {
                        method: "PATCH",
                        body: JSON.stringify({
                            employeeId: Number(manualEmployee),
                        }),
                    }
                );
            }

            if (!data.success) {
                throw new Error(
                    data.message || "Unable to save assignment."
                );
            }

            setManualMessage(
                editorMode === "add"
                    ? "Manual assignment created successfully."
                    : "Employee reassigned successfully."
            );

            setEditorOpen(false);
            setEditingEntry(null);
            setSelected(null);
            setRefresh((n) => n + 1);
        } catch (err) {
            setManualError(
                err.message || "Unable to save assignment."
            );
        } finally {
            setManualSaving(false);
        }
    };

    const generateRoster = async () => {
        if (generating || !canModify) return;

        if (!window.confirm(
            `Generate the roster for ${monthLabel}? Existing generated assignments may be refreshed.`
        )) return;

        try {
            setGenerating(true);
            setGenerateMessage("");
            setGenerateError("");

            const data = await apiRequest("/roster/monthly", {
                method: "POST",
                body: JSON.stringify({ year, month }),
            });

            if (!data.success) {
                throw new Error(data.message || "Roster generation failed.");
            }

            setGenerateMessage(
                `Roster generated: ${data.saved?.savedAssignments ?? 0} assignments and ${data.saved?.savedConflicts ?? 0} conflicts.`
            );

            setSelected(null);
            setRefresh((n) => n + 1);
        } catch (err) {
            setGenerateError(err.message || "Unable to generate roster.");
        } finally {
            setGenerating(false);
        }
    };

    const changePublicationStatus = async () => {
        if (publishing || statusLoading || statusError) return;

        const action = isPublished ? "unpublish" : "publish";

        const confirmed = window.confirm(
            isPublished
                ? `Unpublish ${monthLabel}? This will unlock the roster for editing.`
                : `Publish ${monthLabel}? This will lock the entire month's roster against further edits.`
        );

        if (!confirmed) return;

        try {
            setPublishing(true);
            setPublishMessage("");
            setPublishError("");

            const data = await apiRequest(
                isPublished ? "/roster/unpublish" : "/roster/publish",
                {
                    method: "POST",
                    body: JSON.stringify({ year, month }),
                }
            );

            if (!data.success) {
                throw new Error(data.message || `Unable to ${action} roster.`);
            }

            setPublishMessage(
                isPublished
                    ? `${monthLabel} has been unpublished. Editing is unlocked.`
                    : `${monthLabel} has been published successfully. Editing is locked.`
            );

            setRefresh((n) => n + 1);
        } catch (err) {
            setPublishError(err.message || `Unable to ${action} roster.`);
        } finally {
            setPublishing(false);
        }
    };

    const days = useMemo(
        () =>
            Array.from(
                { length: new Date(year, month, 0).getDate() },
                (_, i) => {
                    const day = i + 1;
                    const date = new Date(year, month - 1, day);

                    return {
                        day,
                        key: `${year}-${pad(month)}-${pad(day)}`,
                        weekday: date.toLocaleDateString("en", {
                            weekday: "short",
                        }),
                        weekend:
                            date.getDay() === 0 ||
                            date.getDay() === 6,
                    };
                }
            ),
        [year, month]
    );

    const pods = useMemo(
        () => unique(roster, "podName"),
        [roster]
    );

    const brands = useMemo(
        () =>
            unique(
                roster.filter((r) => !pod || r.podName === pod),
                "brandName"
            ),
        [roster, pod]
    );

    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();
        const validDates = new Set(days.map((day) => day.key));

        return roster.filter(
            (r) =>
                validDates.has(dateKey(r.date)) &&
                (!pod || r.podName === pod) &&
                (!brand || r.brandName === brand) &&
                (!query ||
                    [
                        r.employeeName,
                        r.employeeEmail,
                        r.podName,
                        r.brandName,
                        r.processName,
                    ].some((value) =>
                        String(value ?? "").toLowerCase().includes(query)
                    ))
        );
    }, [roster, pod, brand, search, days]);

    const { employees, coverage, processes } = useMemo(() => {
        const people = new Map();
        const daily = new Map();
        const mix = new Map();

        filtered.forEach((r) => {
            const id = String(
                r.employeeId ??
                r.employeeEmail ??
                r.employeeName
            );

            if (!people.has(id)) {
                people.set(id, {
                    id,
                    name: r.employeeName,
                    labels: new Set(),
                    shifts: new Map(),
                });
            }

            const person = people.get(id);

            person.labels.add(
                [r.brandName, r.processName].filter(Boolean).join(" · ")
            );

            const key = dateKey(r.date);

            person.shifts.set(key, [
                ...(person.shifts.get(key) || []),
                r,
            ]);

            daily.set(key, (daily.get(key) || 0) + 1);

            const process = r.processName || "Unspecified";
            mix.set(process, (mix.get(process) || 0) + 1);
        });

        return {
            employees: [...people.values()].sort((a, b) =>
                String(a.name).localeCompare(String(b.name))
            ),
            coverage: daily,
            processes: [...mix.entries()].sort((a, b) => b[1] - a[1]),
        };
    }, [filtered]);

    const conflicts = filtered.filter(
        (r) => String(r.status).toLowerCase() === "conflict"
    ).length;

    const lowest = days.length
        ? days.reduce((min, day) =>
            (coverage.get(day.key) || 0) <
                (coverage.get(min.key) || 0)
                ? day
                : min
        )
        : null;

    const moveMonth = (delta) => {
        setPeriod(
            (p) =>
                new Date(
                    p.getFullYear(),
                    p.getMonth() + delta,
                    1
                )
        );

        setEditorOpen(false);
        setGenerateMessage("");
        setGenerateError("");
        setPublishMessage("");
        setPublishError("");
        setManualMessage("");
    };

    const exportCSV = () => {
        const headers = [
            "Date", "Employee", "Email", "Pod",
            "Brand", "Process", "Status",
        ];

        const rows = filtered.map((r) => [
            r.date,
            r.employeeName,
            r.employeeEmail,
            r.podName,
            r.brandName,
            r.processName,
            r.status,
        ]);

        const csv = [headers, ...rows]
            .map((row) => row.map(escapeCSV).join(","))
            .join("\n");

        const url = URL.createObjectURL(
            new Blob(["\uFEFF", csv], {
                type: "text/csv;charset=utf-8;",
            })
        );

        const link = document.createElement("a");
        link.href = url;
        link.download = `roster-${year}-${pad(month)}.csv`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    return (
        <div className="min-w-0 space-y-4 text-slate-800">

            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">Monthly Roster</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage employee assignments and monthly publication.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        aria-label="Filter by pod"
                        className={control}
                        value={pod}
                        disabled={loading}
                        onChange={(e) => {
                            setPod(e.target.value);
                            setBrand("");
                            setSelected(null);
                        }}
                    >
                        <option value="">All pods</option>
                        {pods.map((p) => (
                            <option key={p} value={p}>{p}</option>
                        ))}
                    </select>

                    <div className="relative">
                        <FiSearch className="absolute left-3 top-3 text-slate-400" />
                        <input
                            aria-label="Search roster"
                            placeholder="Search roster..."
                            className={`${control} w-44 pl-9`}
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setSelected(null);
                            }}
                        />
                    </div>

                    <button
                        className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                        onClick={generateRoster}
                        disabled={loading || generating || !canModify}
                    >
                        {generating ? "Generating..." : "Generate Roster"}
                    </button>

                    <button
                        title="Add manual assignment"
                        aria-label="Add manual assignment"
                        className="flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
                        disabled={!canModify || loading}
                        onClick={() => openAddAssignment()}
                    >
                        <FiPlus /> Add Assignment
                    </button>

                    <button
                        title="Refresh"
                        aria-label="Refresh roster"
                        className={control}
                        disabled={loading || statusLoading || generating || publishing}
                        onClick={() => setRefresh((n) => n + 1)}
                    >
                        <FiRefreshCw className={loading ? "animate-spin" : ""} />
                    </button>

                    <button
                        className={control}
                        disabled={loading || !filtered.length}
                        onClick={exportCSV}
                        title="Download CSV"
                        aria-label="Download CSV"
                    >
                        <FiDownload />
                    </button>
                </div>
            </div>

            {/* Publication status */}
            <div className={`${panel} flex flex-wrap items-center justify-between gap-4 p-4`}>
                <div className="flex items-center gap-3">
                    <div className={`rounded-xl p-3 ${isPublished
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}>
                        {isPublished ? <FiLock size={21} /> : <FiUnlock size={21} />}
                    </div>

                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-semibold">{monthLabel}</h2>

                            {statusLoading ? (
                                <span className="text-xs text-slate-500">Checking status...</span>
                            ) : statusError ? (
                                <span className="text-xs font-medium text-red-600">Status unavailable</span>
                            ) : (
                                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isPublished
                                        ? "bg-emerald-100 text-emerald-700"
                                        : "bg-amber-100 text-amber-700"
                                    }`}>
                                    {isPublished ? "Published" : "Draft"}
                                </span>
                            )}
                        </div>

                        <p className="mt-1 text-xs text-slate-500">
                            {isPublished
                                ? "This month's roster is locked against changes."
                                : "This month's roster is editable and can be regenerated."}
                        </p>
                    </div>
                </div>

                <button
                    onClick={changePublicationStatus}
                    disabled={
                        loading || statusLoading || !!statusError ||
                        publishing || generating || !monthStatus
                    }
                    className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${isPublished
                            ? "bg-amber-600 hover:bg-amber-700"
                            : "bg-emerald-700 hover:bg-emerald-800"
                        }`}
                >
                    {isPublished ? <FiUnlock /> : <FiCheckCircle />}
                    {publishing
                        ? "Processing..."
                        : isPublished
                            ? "Unpublish Roster"
                            : "Publish Roster"}
                </button>
            </div>

            {statusError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {statusError} Editing and publishing are disabled until status can be verified.
                </div>
            )}

            {publishMessage && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                    {publishMessage}
                </div>
            )}

            {publishError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {publishError}
                </div>
            )}

            {generateMessage && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                    {generateMessage}
                </div>
            )}

            {generateError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {generateError}
                </div>
            )}

            {manualMessage && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                    {manualMessage}
                </div>
            )}

            {/* Month navigation */}
            <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-3`}>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        aria-label="Previous month"
                        className={control}
                        onClick={() => moveMonth(-1)}
                    >
                        <FiChevronLeft />
                    </button>

                    <span className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold">
                        {monthLabel}
                    </span>

                    <button
                        aria-label="Next month"
                        className={control}
                        onClick={() => moveMonth(1)}
                    >
                        <FiChevronRight />
                    </button>

                    {!loading && !error && (
                        <span className="text-xs text-slate-500">
                            {filtered.length} shifts · {employees.length} employees
                            {conflicts > 0 && ` · ${conflicts} conflicts`}
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap gap-1">
                    {["", ...brands].map((b) => (
                        <button
                            key={b}
                            onClick={() => {
                                setBrand(b);
                                setSelected(null);
                            }}
                            className={`rounded-lg px-3 py-2 text-xs font-medium ${brand === b
                                    ? "bg-blue-700 text-white"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                        >
                            {b || "All brands"}
                        </button>
                    ))}
                </div>
            </div>

            {/* Calendar */}
            {loading ? (
                <div className={`${panel} p-8 text-sm text-slate-500`}>
                    Loading roster...
                </div>
            ) : error ? (
                <div className={`${panel} p-5 text-red-700`}>
                    {error}
                    <button
                        className="ml-3 underline"
                        onClick={() => setRefresh((n) => n + 1)}
                    >
                        Retry
                    </button>
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        {processes.map(([name]) => (
                            <span key={name} className="flex items-center gap-1.5">
                                <span className="rounded bg-teal-50 px-1.5 py-1 font-semibold text-teal-800">
                                    {processCode(name)}
                                </span>
                                {name}
                            </span>
                        ))}
                        <span>— No assignment</span>
                        <span className="ml-auto">Click a shift to inspect details</span>
                    </div>

                    <div className={`${panel} overflow-x-auto`}>
                        <table className="w-full border-collapse text-xs">
                            <thead className="bg-slate-100 text-slate-600">
                                <tr>
                                    <th className="sticky left-0 z-10 min-w-40 bg-slate-100 px-3 py-3 text-left">
                                        Employee
                                    </th>

                                    {days.map((day) => (
                                        <th
                                            key={day.key}
                                            className="min-w-10 border-l border-slate-200 px-1 py-2 text-center"
                                        >
                                            <div>{day.weekday}</div>
                                            <div>{pad(day.day)}</div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody>
                                {employees.map((person) => (
                                    <tr key={person.id} className="border-t border-slate-200">
                                        <th
                                            scope="row"
                                            className="sticky left-0 z-10 bg-white px-3 py-3 text-left align-top"
                                        >
                                            <div className="font-semibold text-slate-800">
                                                {person.name}
                                            </div>
                                            <div className="mt-1 max-w-40 font-normal text-slate-500">
                                                {[...person.labels].join("; ")}
                                            </div>
                                        </th>

                                        {days.map((day) => {
                                            const shifts = person.shifts.get(day.key) || [];

                                            return (
                                                <td
                                                    key={day.key}
                                                    className={`border-l border-slate-100 px-1 py-2 text-center ${day.weekend ? "bg-slate-50" : ""
                                                        }`}
                                                >
                                                    {shifts.length ? (
                                                        <button
                                                            title={`${person.name}, ${day.key}: ${shifts.map((s) => s.processName).join(", ")}`}
                                                            onClick={() => setSelected({
                                                                shifts,
                                                                date: day.key,
                                                            })}
                                                            className={`rounded px-1.5 py-1 font-semibold ${shifts.some((s) => s.status === "conflict")
                                                                    ? "bg-red-50 text-red-700"
                                                                    : "bg-teal-50 text-teal-800"
                                                                }`}
                                                        >
                                                            {processCode(shifts[0].processName)}
                                                            {shifts.length > 1 && ` +${shifts.length - 1}`}
                                                        </button>
                                                    ) : (
                                                        <span className="text-slate-400">—</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}

                                <tr className="border-t border-slate-200 bg-slate-100 font-semibold">
                                    <th className="sticky left-0 bg-slate-100 px-3 py-3 text-left">
                                        Daily coverage
                                    </th>
                                    {days.map((day) => (
                                        <td key={day.key} className="border-l border-slate-200 text-center">
                                            {coverage.get(day.key) || 0}
                                        </td>
                                    ))}
                                </tr>
                            </tbody>
                        </table>

                        {!employees.length && (
                            <p className="p-6 text-center text-sm text-slate-500">
                                No assignments match this period and filters.
                            </p>
                        )}
                    </div>

                    {/* Analytics */}
                    <div className="grid gap-3 md:grid-cols-3">
                        <section className={`${panel} p-4`}>
                            <h2 className="font-semibold">Process Mix</h2>
                            <p className="mt-1 text-xs text-slate-500">{filtered.length} shifts</p>

                            <div className="mt-3 space-y-2 text-sm">
                                {processes.map(([name, count]) => (
                                    <div key={name} className="flex justify-between gap-2">
                                        <span>{name}</span>
                                        <span className="text-slate-500">
                                            {count} ({filtered.length
                                                ? Math.round(count / filtered.length * 100)
                                                : 0}%)
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className={`${panel} p-4`}>
                            <h2 className="font-semibold">Daily Coverage</h2>
                            <p className="mt-3 text-sm">
                                Average per day:{" "}
                                {days.length ? (filtered.length / days.length).toFixed(1) : "0.0"}
                            </p>
                            <p className="mt-2 text-sm text-slate-500">
                                Lowest: {lowest ? `${monthLabel.split(" ")[0]} ${lowest.day}` : "—"}
                                {" · "}
                                {lowest ? coverage.get(lowest.key) || 0 : 0} shifts
                            </p>
                        </section>

                        <section className={`${panel} p-4`}>
                            <h2 className="font-semibold">Shift Inspector</h2>

                            {selected ? (
                                <div className="mt-3 space-y-3 text-sm">
                                    <p className="text-xs text-slate-500">{selected.date}</p>

                                    {selected.shifts.map((r, i) => (
                                        <div
                                            key={r.rosterEntryId ?? i}
                                            className="rounded-lg border border-slate-200 p-3"
                                        >
                                            <p className="font-semibold">{r.employeeName}</p>
                                            <p className="text-slate-600">
                                                {[r.brandName, r.processName, r.podName]
                                                    .filter(Boolean).join(" · ")}
                                            </p>

                                            <span className={`mt-1 inline-block rounded-full px-2 py-1 text-xs ${statusStyle(r.status)}`}>
                                                {r.status || "Unknown"}
                                            </span>

                                            {r.status === "scheduled" && (
                                                <button
                                                    disabled={!canModify}
                                                    onClick={() => openReassign(r)}
                                                    className="mt-3 flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40"
                                                >
                                                    <FiEdit2 /> Reassign employee
                                                </button>
                                            )}
                                        </div>
                                    ))}

                                    {canModify && (
                                        <button
                                            onClick={() => openAddAssignment(selected.date)}
                                            className="flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                                        >
                                            <FiPlus /> Add assignment on this date
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <p className="mt-3 text-sm text-slate-500">
                                    Select a shift in the calendar.
                                </p>
                            )}
                        </section>
                    </div>
                </>
            )}

            {/* Manual assignment modal */}
            {editorOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
                        <div className="mb-5 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold">
                                    {editorMode === "add" ? "Add Manual Assignment" : "Reassign Employee"}
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    {editorMode === "add"
                                        ? "Assign an eligible employee to an operating process."
                                        : "Select an eligible replacement employee."}
                                </p>
                            </div>

                            <button
                                onClick={closeEditor}
                                disabled={manualSaving}
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                            >
                                <FiX />
                            </button>
                        </div>

                        <form onSubmit={saveManualAssignment} className="space-y-4">
                            <div>
                                <label className="mb-1 block text-sm font-medium">
                                    Date
                                </label>
                                <input
                                    type="date"
                                    required
                                    className={`${control} w-full`}
                                    value={manualDate}
                                    min={`${year}-${pad(month)}-01`}
                                    max={`${year}-${pad(month)}-${pad(new Date(year, month, 0).getDate())}`}
                                    disabled={editorMode === "reassign"}
                                    onChange={(e) => {
                                        setManualDate(e.target.value);
                                        setManualBrandProcess("");
                                        setManualEmployee("");
                                    }}
                                />
                            </div>

                            {editorMode === "reassign" ? (
                                <div>
                                    <label className="mb-1 block text-sm font-medium">
                                        Process
                                    </label>
                                    <input
                                        readOnly
                                        className={`${control} w-full bg-slate-50`}
                                        value={`${editingEntry?.brandName} · ${editingEntry?.processName}`}
                                    />
                                </div>
                            ) : (
                                <div>
                                    <label className="mb-1 block text-sm font-medium">
                                        Brand and Process
                                    </label>
                                    <select
                                        required
                                        className={`${control} w-full`}
                                        value={manualBrandProcess}
                                        onChange={(e) => {
                                            setManualBrandProcess(e.target.value);
                                            setManualEmployee("");
                                        }}
                                        disabled={!manualDate || optionsLoading}
                                    >
                                        <option value="">Select process</option>
                                        {manualOptions.map((option) => (
                                            <option
                                                key={option.brandProcessId}
                                                value={option.brandProcessId}
                                            >
                                                {option.brandName} · {option.processName}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label className="mb-1 block text-sm font-medium">
                                    {editorMode === "add" ? "Employee" : "Replacement employee"}
                                </label>

                                <select
                                    required
                                    className={`${control} w-full`}
                                    value={manualEmployee}
                                    onChange={(e) => setManualEmployee(e.target.value)}
                                    disabled={
                                        optionsLoading ||
                                        !manualBrandProcess ||
                                        !eligibleEmployees.length
                                    }
                                >
                                    <option value="">
                                        {optionsLoading
                                            ? "Loading eligible employees..."
                                            : !manualBrandProcess
                                                ? "Select a process first"
                                                : !eligibleEmployees.length
                                                    ? "No eligible employees available"
                                                    : "Select employee"}
                                    </option>

                                    {eligibleEmployees.map((employee) => (
                                        <option key={employee.id} value={employee.id}>
                                            {employee.name} · {employee.email}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {optionsLoading && (
                                <p className="text-xs text-slate-500">
                                    Checking eligibility and availability...
                                </p>
                            )}

                            {manualError && (
                                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                    {manualError}
                                </div>
                            )}

                            {editorMode === "add" && selectedOption && (
                                <p className="text-xs text-slate-500">
                                    Required staffing: {selectedOption.minimumStaff}.
                                </p>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={closeEditor}
                                    disabled={manualSaving}
                                    className={`${control}`}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={
                                        manualSaving ||
                                        optionsLoading ||
                                        !manualEmployee ||
                                        !canModify
                                    }
                                    className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                                >
                                    {manualSaving
                                        ? "Saving..."
                                        : editorMode === "add"
                                            ? "Add Assignment"
                                            : "Save Reassignment"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
