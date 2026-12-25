import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import {
    FiPlus,
    FiSearch,
    FiLayers,
    FiUsers,
    FiCalendar,
    FiCheckCircle,
    FiXCircle,
    FiRefreshCw,
} from "react-icons/fi";

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const button = "rounded-lg px-4 py-2 text-sm font-medium transition";
const input = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500";

export const Brands = () => {
    const now = new Date();

    const [brands, setBrands] = useState([]);
    const [roster, setRoster] = useState([]);
    const [selectedBrand, setSelectedBrand] = useState(null);
    const [search, setSearch] = useState("");
    const [name, setName] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [month, setMonth] = useState(now.getMonth() + 1);
    const [year, setYear] = useState(now.getFullYear());
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const loadData = async () => {
        try {
            setLoading(true);
            setError("");

            const [brandData, rosterData] = await Promise.all([
                apiRequest("/brands"),
                apiRequest(`/roster/dashboard?year=${year}&month=${month}`),
            ]);

            setBrands(brandData.brands || []);
            setRoster(rosterData.roster || []);
        } catch (err) {
            setError(err.message || "Unable to load brand data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [month, year]);

    const filteredBrands = useMemo(() => {
        return brands.filter((brand) =>
            brand.name.toLowerCase().includes(search.toLowerCase())
        );
    }, [brands, search]);

    const brandEntries = useMemo(() => {
        if (!selectedBrand) return [];

        return roster.filter(
            (entry) => Number(entry.brandId) === Number(selectedBrand.id)
        );
    }, [roster, selectedBrand]);

    const analysis = useMemo(() => ({
        assignments: brandEntries.length,
        employees: new Set(brandEntries.map((entry) => entry.employeeId)).size,
        processes: new Set(brandEntries.map((entry) => entry.processId)).size,
        scheduled: brandEntries.filter((entry) => entry.status === "scheduled").length,
        completed: brandEntries.filter((entry) => entry.status === "completed").length,
        absent: brandEntries.filter((entry) => entry.status === "absent").length,
    }), [brandEntries]);

    const handleCreate = async (e) => {
        e.preventDefault();

        if (!name.trim()) return;

        try {
            setSaving(true);
            setError("");

            const result = await apiRequest("/brands", {
                method: "POST",
                body: JSON.stringify({ name: name.trim() }),
            });

            setBrands((prev) => [...prev, result.brand]);
            setSelectedBrand(result.brand);
            setName("");
            setShowForm(false);
        } catch (err) {
            setError(err.message || "Could not create brand.");
        } finally {
            setSaving(false);
        }
    };

    const toggleStatus = async (brand) => {
        try {
            const result = await apiRequest(`/brands/${brand.id}/status`, {
                method: "PATCH",
                body: JSON.stringify({ isActive: !brand.isActive }),
            });

            setBrands((prev) =>
                prev.map((item) =>
                    item.id === brand.id ? result.brand : item
                )
            );

            if (selectedBrand?.id === brand.id) {
                setSelectedBrand(result.brand);
            }
        } catch (err) {
            setError(err.message || "Could not update brand status.");
        }
    };

    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ];

    return (
        <div className="space-y-6 p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">
                        Brand Management
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Create brands and analyse their workforce and roster.
                    </p>
                </div>

                <button
                    onClick={() => setShowForm(!showForm)}
                    className={`${button} flex items-center gap-2 bg-indigo-600 text-white hover:bg-indigo-700`}
                >
                    <FiPlus /> Create Brand
                </button>
            </div>

            {error && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {showForm && (
                <form onSubmit={handleCreate} className={card}>
                    <h2 className="mb-3 font-semibold text-slate-800">
                        Create New Brand
                    </h2>

                    <div className="flex flex-wrap gap-3">
                        <input
                            className={`${input} min-w-0 flex-1`}
                            placeholder="Enter brand name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />

                        <button
                            disabled={saving}
                            className={`${button} bg-indigo-600 text-white disabled:opacity-50`}
                        >
                            {saving ? "Creating..." : "Save Brand"}
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className={`${button} bg-slate-100 text-slate-700`}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className={card}>
                    <p className="text-sm text-slate-500">Total Brands</p>
                    <p className="mt-2 text-3xl font-bold text-slate-800">
                        {brands.length}
                    </p>
                </div>

                <div className={card}>
                    <p className="text-sm text-slate-500">Active Brands</p>
                    <p className="mt-2 text-3xl font-bold text-emerald-600">
                        {brands.filter((b) => b.isActive).length}
                    </p>
                </div>

                <div className={card}>
                    <p className="text-sm text-slate-500">Inactive Brands</p>
                    <p className="mt-2 text-3xl font-bold text-slate-500">
                        {brands.filter((b) => !b.isActive).length}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                <section className={`${card} xl:col-span-1`}>
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="font-semibold text-slate-800">
                            Brand Directory
                        </h2>
                        <button
                            onClick={loadData}
                            className="text-slate-500 hover:text-indigo-600"
                            title="Refresh"
                        >
                            <FiRefreshCw />
                        </button>
                    </div>

                    <div className="relative mb-4">
                        <FiSearch className="absolute left-3 top-3 text-slate-400" />
                        <input
                            className={`${input} pl-9`}
                            placeholder="Search brands..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    {loading ? (
                        <p className="py-6 text-center text-sm text-slate-500">
                            Loading brands...
                        </p>
                    ) : filteredBrands.length === 0 ? (
                        <p className="py-6 text-center text-sm text-slate-500">
                            No brands found.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {filteredBrands.map((brand) => (
                                <div
                                    key={brand.id}
                                    className={`flex items-center justify-between gap-2 rounded-lg border p-3 ${
                                        selectedBrand?.id === brand.id
                                            ? "border-indigo-400 bg-indigo-50"
                                            : "border-slate-100 hover:bg-slate-50"
                                    }`}
                                >
                                    <button
                                        onClick={() => setSelectedBrand(brand)}
                                        className="min-w-0 flex-1 text-left"
                                    >
                                        <p className="truncate font-medium text-slate-800">
                                            {brand.name}
                                        </p>
                                        <p className={`mt-1 text-xs ${
                                            brand.isActive
                                                ? "text-emerald-600"
                                                : "text-slate-400"
                                        }`}>
                                            {brand.isActive ? "Active" : "Inactive"}
                                        </p>
                                    </button>

                                    <button
                                        onClick={() => toggleStatus(brand)}
                                        className="text-xs text-indigo-600 hover:underline"
                                    >
                                        {brand.isActive ? "Deactivate" : "Activate"}
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <section className={`${card} xl:col-span-2`}>
                    {!selectedBrand ? (
                        <div className="flex min-h-64 flex-col items-center justify-center text-center">
                            <FiLayers className="mb-3 text-4xl text-slate-300" />
                            <h2 className="font-semibold text-slate-700">
                                Select a Brand
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Choose a brand from the directory to view its analysis.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-xl font-bold text-slate-800">
                                        {selectedBrand.name}
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-500">
                                        Monthly brand performance and resource analysis
                                    </p>
                                </div>

                                <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                                    selectedBrand.isActive
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-slate-100 text-slate-600"
                                }`}>
                                    {selectedBrand.isActive ? "Active" : "Inactive"}
                                </span>
                            </div>

                            <div className="mb-5 flex flex-wrap gap-2">
                                <select
                                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                                    value={month}
                                    onChange={(e) => setMonth(Number(e.target.value))}
                                >
                                    {months.map((m, i) => (
                                        <option key={m} value={i + 1}>{m}</option>
                                    ))}
                                </select>

                                <input
                                    type="number"
                                    className="w-24 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                                    value={year}
                                    onChange={(e) => setYear(Number(e.target.value))}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                                {[
                                    { label: "Roster Assignments", value: analysis.assignments, icon: <FiCalendar /> },
                                    { label: "Employees Allocated", value: analysis.employees, icon: <FiUsers /> },
                                    { label: "Processes", value: analysis.processes, icon: <FiLayers /> },
                                    { label: "Scheduled", value: analysis.scheduled, icon: <FiCalendar /> },
                                    { label: "Completed", value: analysis.completed, icon: <FiCheckCircle /> },
                                    { label: "Absent", value: analysis.absent, icon: <FiXCircle /> },
                                ].map((item) => (
                                    <div key={item.label} className="rounded-lg bg-slate-50 p-4">
                                        <div className="flex items-center gap-2 text-sm text-slate-500">
                                            {item.icon}
                                            {item.label}
                                        </div>
                                        <p className="mt-2 text-2xl font-bold text-slate-800">
                                            {item.value}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-6">
                                <h3 className="mb-3 font-semibold text-slate-800">
                                    Process-wise Allocation
                                </h3>

                                {analysis.processes === 0 ? (
                                    <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                                        No roster assignments found for this brand in the selected month.
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {[...new Set(brandEntries.map((e) => e.processName))].map((process) => {
                                            const entries = brandEntries.filter(
                                                (e) => e.processName === process
                                            );

                                            return (
                                                <div key={process} className="rounded-lg border border-slate-100 p-3">
                                                    <div className="flex justify-between gap-2">
                                                        <span className="font-medium text-slate-700">
                                                            {process}
                                                        </span>
                                                        <span className="text-sm text-slate-500">
                                                            {entries.length} assignments
                                                        </span>
                                                    </div>
                                                    <p className="mt-1 text-xs text-slate-500">
                                                        {new Set(entries.map((e) => e.employeeId)).size} employees allocated
                                                    </p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="mt-6">
                                <h3 className="mb-3 font-semibold text-slate-800">
                                    Recent Roster Entries
                                </h3>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-slate-50 text-slate-500">
                                            <tr>
                                                <th className="p-3">Date</th>
                                                <th className="p-3">Process</th>
                                                <th className="p-3">Employee</th>
                                                <th className="p-3">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {brandEntries.slice(0, 10).map((entry) => (
                                                <tr key={entry.rosterEntryId} className="border-b border-slate-100">
                                                    <td className="p-3">{String(entry.date).slice(0, 10)}</td>
                                                    <td className="p-3">{entry.processName}</td>
                                                    <td className="p-3">{entry.employeeName}</td>
                                                    <td className="p-3 capitalize">{entry.status}</td>
                                                </tr>
                                            ))}
                                            {brandEntries.length === 0 && (
                                                <tr>
                                                    <td colSpan="4" className="p-4 text-center text-slate-500">
                                                        No assignments for this month.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}
                </section>
            </div>
        </div>
    );
};