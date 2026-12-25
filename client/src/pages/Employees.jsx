import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import {
    FiUsers,
    FiSearch,
    FiRefreshCw,
    FiMail,
    FiLayers,
    FiCalendar,
    FiCheckCircle,
    FiXCircle,
    FiClock,
    FiX,
} from "react-icons/fi";

const card =
    "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";

const days = [
    "monday", "tuesday", "wednesday", "thursday",
    "friday", "saturday", "sunday",
];

export const Employees = () => {
    const [employees, setEmployees] = useState([]);
    const [selected, setSelected] = useState(null);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadEmployees = async () => {
        try {
            setLoading(true);
            setError("");

            const data = await apiRequest("/employees");
            setEmployees(data.employees || []);

            setSelected((current) => {
                if (!current) return null;
                return (data.employees || []).find(
                    (employee) => employee.id === current.id
                ) || null;
            });
        } catch (err) {
            setError(err.message || "Unable to load employees.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadEmployees();
    }, []);

    const filteredEmployees = useMemo(() => {
        return employees.filter((employee) => {
            const matchesSearch =
                employee.name.toLowerCase().includes(search.toLowerCase()) ||
                employee.email.toLowerCase().includes(search.toLowerCase()) ||
                String(employee.id).includes(search);

            const matchesStatus =
                statusFilter === "all" ||
                (statusFilter === "active" && employee.isActive) ||
                (statusFilter === "inactive" && !employee.isActive);

            return matchesSearch && matchesStatus;
        });
    }, [employees, search, statusFilter]);

    const stats = {
        total: employees.length,
        active: employees.filter((e) => e.isActive).length,
        inactive: employees.filter((e) => !e.isActive).length,
        pods: new Set(employees.map((e) => e.podId).filter(Boolean)).size,
    };

    const formatDate = (date) => {
        if (!date) return "—";
        return new Date(`${String(date).slice(0, 10)}T00:00:00`)
            .toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
            });
    };

    const titleCase = (value) =>
        String(value || "").replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

    return (
        <div className="space-y-6 p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">
                        Employee Management
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Employee profiles, pod allocation, availability and roster history.
                    </p>
                </div>

                <button
                    onClick={loadEmployees}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                    <FiRefreshCw /> Refresh
                </button>
            </div>

            {error && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                    { label: "Total Employees", value: stats.total, icon: <FiUsers /> },
                    { label: "Active", value: stats.active, icon: <FiCheckCircle /> },
                    { label: "Inactive", value: stats.inactive, icon: <FiXCircle /> },
                    { label: "Pods", value: stats.pods, icon: <FiLayers /> },
                ].map((item) => (
                    <div key={item.label} className={card}>
                        <div className="flex items-center gap-2 text-sm text-slate-500">
                            {item.icon}
                            {item.label}
                        </div>
                        <p className="mt-2 text-3xl font-bold text-slate-800">
                            {item.value}
                        </p>
                    </div>
                ))}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                    <FiSearch className="absolute left-3 top-3 text-slate-400" />
                    <input
                        className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
                        placeholder="Search by name, email or employee ID..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <select
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                >
                    <option value="all">All Employees</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                </select>
            </div>

            {loading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                    Loading employees...
                </div>
            ) : filteredEmployees.length === 0 ? (
                <div className={`${card} py-12 text-center text-sm text-slate-500`}>
                    No employees found.
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredEmployees.map((employee) => (
                        <button
                            key={employee.id}
                            onClick={() => setSelected(employee)}
                            className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-lg font-bold text-indigo-700">
                                        {employee.name?.charAt(0)?.toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="truncate font-semibold text-slate-800">
                                            {employee.name}
                                        </h3>
                                        <p className="text-xs text-slate-400">
                                            Employee #{employee.id}
                                        </p>
                                    </div>
                                </div>

                                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${
                                    employee.isActive
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-slate-100 text-slate-500"
                                }`}>
                                    {employee.isActive ? "Active" : "Inactive"}
                                </span>
                            </div>

                            <div className="mt-4 space-y-2 text-sm text-slate-500">
                                <p className="flex items-center gap-2 truncate">
                                    <FiMail /> {employee.email}
                                </p>
                                <p className="flex items-center gap-2">
                                    <FiLayers />
                                    {employee.podName || "No pod assigned"}
                                </p>
                                <p className="flex items-center gap-2">
                                    <FiCalendar />
                                    {employee.weeklyOffs?.length
                                        ? employee.weeklyOffs.map(titleCase).join(", ")
                                        : "No weekly off configured"}
                                </p>
                            </div>

                            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                                <span>
                                    {employee.eligibleProcesses?.length || 0} eligible processes
                                </span>
                                <span>
                                    {employee.rosterSummary?.total || 0} roster entries
                                </span>
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {selected && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-6"
                    onClick={() => setSelected(null)}
                >
                    <div
                        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-slate-50 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white p-5">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
                                    Employee Profile
                                </p>
                                <h2 className="text-xl font-bold text-slate-800">
                                    {selected.name}
                                </h2>
                            </div>
                            <button
                                onClick={() => setSelected(null)}
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                            >
                                <FiX size={20} />
                            </button>
                        </div>

                        <div className="space-y-5 p-5">
                            <section className={card}>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <p className="text-sm text-slate-500">
                                            Employee ID
                                        </p>
                                        <p className="text-xl font-bold text-slate-800">
                                            #{selected.id}
                                        </p>
                                    </div>
                                    <span className={`rounded-full px-3 py-1 text-sm ${
                                        selected.isActive
                                            ? "bg-emerald-50 text-emerald-700"
                                            : "bg-slate-100 text-slate-500"
                                    }`}>
                                        {selected.isActive ? "Active Employee" : "Inactive Employee"}
                                    </span>
                                </div>

                                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <p className="text-xs text-slate-400">Full Name</p>
                                        <p className="font-medium text-slate-800">{selected.name}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-400">Email</p>
                                        <p className="break-all font-medium text-slate-800">{selected.email}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-400">Pod</p>
                                        <p className="font-medium text-slate-800">
                                            {selected.podName || "Not assigned"}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-400">Pod Lead</p>
                                        <p className="font-medium text-slate-800">
                                            {selected.podLeadName || "Not assigned"}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            <section className={card}>
                                <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-800">
                                    <FiCalendar /> Weekly Offs
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                    {days.map((day) => {
                                        const isOff = selected.weeklyOffs?.includes(day);
                                        return (
                                            <span
                                                key={day}
                                                className={`rounded-lg px-3 py-2 text-xs font-medium ${
                                                    isOff
                                                        ? "bg-amber-100 text-amber-800"
                                                        : "bg-slate-100 text-slate-500"
                                                }`}
                                            >
                                                {titleCase(day)}
                                                {isOff ? " · Off" : ""}
                                            </span>
                                        );
                                    })}
                                </div>
                            </section>

                            <section className={card}>
                                <h3 className="mb-3 font-semibold text-slate-800">
                                    Roster Statistics
                                </h3>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                    {[
                                        ["Total", selected.rosterSummary?.total || 0],
                                        ["Scheduled", selected.rosterSummary?.scheduled || 0],
                                        ["Completed", selected.rosterSummary?.completed || 0],
                                        ["Absent", selected.rosterSummary?.absent || 0],
                                    ].map(([label, value]) => (
                                        <div key={label} className="rounded-lg bg-slate-50 p-3">
                                            <p className="text-xs text-slate-500">{label}</p>
                                            <p className="mt-1 text-2xl font-bold text-slate-800">{value}</p>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            <section className={card}>
                                <h3 className="mb-3 font-semibold text-slate-800">
                                    Eligible Brands & Processes
                                </h3>

                                {selected.eligibleProcesses?.length ? (
                                    <div className="space-y-2">
                                        {selected.eligibleProcesses.map((item) => (
                                            <div
                                                key={item.brandProcessId}
                                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3"
                                            >
                                                <div>
                                                    <p className="font-medium text-slate-800">
                                                        {item.brandName}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {item.processName}
                                                    </p>
                                                </div>
                                                <span className="text-xs text-slate-500">
                                                    Minimum staff: {item.minimumStaff}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-500">
                                        No process eligibility configured.
                                    </p>
                                )}
                            </section>

                            <section className={card}>
                                <h3 className="mb-3 font-semibold text-slate-800">
                                    Availability & Leave Records
                                </h3>

                                {selected.availability?.length ? (
                                    <div className="space-y-2">
                                        {selected.availability.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3"
                                            >
                                                <div>
                                                    <p className="font-medium text-slate-800">
                                                        {titleCase(item.availabilityType)}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {item.reason || "No reason provided"}
                                                    </p>
                                                </div>
                                                <span className="text-xs text-slate-500">
                                                    {formatDate(item.date)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-500">
                                        No availability or leave records.
                                    </p>
                                )}
                            </section>

                            <section className={card}>
                                <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-800">
                                    <FiClock /> Recent Roster History
                                </h3>

                                {selected.recentRoster?.length ? (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-slate-50 text-slate-500">
                                                <tr>
                                                    <th className="p-3">Date</th>
                                                    <th className="p-3">Brand</th>
                                                    <th className="p-3">Process</th>
                                                    <th className="p-3">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {selected.recentRoster.map((entry) => (
                                                    <tr key={entry.id} className="border-b border-slate-100">
                                                        <td className="p-3">{formatDate(entry.date)}</td>
                                                        <td className="p-3">{entry.brandName}</td>
                                                        <td className="p-3">{entry.processName}</td>
                                                        <td className="p-3 capitalize">{entry.status}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-500">
                                        No roster history available.
                                    </p>
                                )}
                            </section>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};