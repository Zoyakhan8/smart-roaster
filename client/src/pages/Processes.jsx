import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import { FiPlus, FiLayers, FiRefreshCw } from "react-icons/fi";

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const input =
    "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500";
const button =
    "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50";

export const Processes = () => {
    const [processes, setProcesses] = useState([]);
    const [brands, setBrands] = useState([]);
    const [brandProcesses, setBrandProcesses] = useState([]);

    const [processName, setProcessName] = useState("");
    const [brandId, setBrandId] = useState("");
    const [processId, setProcessId] = useState("");
    const [minimumStaff, setMinimumStaff] = useState("1");

    const [loading, setLoading] = useState(true);
    const [savingProcess, setSavingProcess] = useState(false);
    const [savingCombination, setSavingCombination] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const loadData = async () => {
        try {
            setLoading(true);
            setError("");

            const [processData, brandData, combinationData] =
                await Promise.all([
                    apiRequest("/processes"),
                    apiRequest("/brands"),
                    apiRequest("/processes/brand-processes"),
                ]);

            setProcesses(processData.processes || []);
            setBrands(brandData.brands || []);
            setBrandProcesses(combinationData.brandProcesses || []);
        } catch (err) {
            setError(err.message || "Failed to load process data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleCreateProcess = async (e) => {
        e.preventDefault();

        try {
            setSavingProcess(true);
            setError("");
            setSuccess("");

            const result = await apiRequest("/processes", {
                method: "POST",
                body: JSON.stringify({ name: processName.trim() }),
            });

            setProcesses((prev) => [...prev, result.process]);
            setProcessName("");
            setSuccess("Process created successfully.");
        } catch (err) {
            setError(err.message || "Failed to create process.");
        } finally {
            setSavingProcess(false);
        }
    };

    const handleCreateCombination = async (e) => {
        e.preventDefault();

        try {
            setSavingCombination(true);
            setError("");
            setSuccess("");

            const result = await apiRequest("/processes/brand-processes", {
                method: "POST",
                body: JSON.stringify({
                    brandId: Number(brandId),
                    processId: Number(processId),
                    minimumStaff: Number(minimumStaff),
                }),
            });

            setBrandProcesses((prev) => [
                ...prev,
                result.brandProcess,
            ]);

            setBrandId("");
            setProcessId("");
            setMinimumStaff("1");

            setSuccess("Brand-process combination created successfully.");
        } catch (err) {
            setError(err.message || "Failed to create combination.");
        } finally {
            setSavingCombination(false);
        }
    };

    const activeBrands = brands.filter((brand) => brand.isActive);

    return (
        <div className="space-y-6 p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">
                        Process Management
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage processes and configure brand-wise staffing.
                    </p>
                </div>

                <button
                    onClick={loadData}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                    <FiRefreshCw /> Refresh
                </button>
            </div>

            {error && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {success && (
                <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                    {success}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className={card}>
                    <p className="text-sm text-slate-500">Total Processes</p>
                    <p className="mt-2 text-3xl font-bold text-slate-800">
                        {processes.length}
                    </p>
                </div>

                <div className={card}>
                    <p className="text-sm text-slate-500">Active Brands</p>
                    <p className="mt-2 text-3xl font-bold text-emerald-600">
                        {activeBrands.length}
                    </p>
                </div>

                <div className={card}>
                    <p className="text-sm text-slate-500">
                        Brand-Process Combinations
                    </p>
                    <p className="mt-2 text-3xl font-bold text-indigo-600">
                        {brandProcesses.length}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className={card}>
                    <div className="mb-4 flex items-center gap-2">
                        <FiPlus className="text-indigo-600" />
                        <h2 className="font-semibold text-slate-800">
                            Create New Process
                        </h2>
                    </div>

                    <form onSubmit={handleCreateProcess} className="space-y-3">
                        <div>
                            <label className="mb-1 block text-sm text-slate-600">
                                Process Name
                            </label>
                            <input
                                className={input}
                                placeholder="e.g. Customer Support"
                                value={processName}
                                onChange={(e) => setProcessName(e.target.value)}
                                required
                            />
                        </div>

                        <button
                            disabled={savingProcess}
                            className={button}
                        >
                            {savingProcess ? "Creating..." : "Create Process"}
                        </button>
                    </form>
                </section>

                <section className={card}>
                    <div className="mb-4 flex items-center gap-2">
                        <FiLayers className="text-indigo-600" />
                        <h2 className="font-semibold text-slate-800">
                            Create Brand-Process
                        </h2>
                    </div>

                    <form
                        onSubmit={handleCreateCombination}
                        className="space-y-3"
                    >
                        <div>
                            <label className="mb-1 block text-sm text-slate-600">
                                Select Brand
                            </label>
                            <select
                                className={input}
                                value={brandId}
                                onChange={(e) => setBrandId(e.target.value)}
                                required
                            >
                                <option value="">Choose brand</option>
                                {activeBrands.map((brand) => (
                                    <option key={brand.id} value={brand.id}>
                                        {brand.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm text-slate-600">
                                Select Process
                            </label>
                            <select
                                className={input}
                                value={processId}
                                onChange={(e) => setProcessId(e.target.value)}
                                required
                            >
                                <option value="">Choose process</option>
                                {processes.map((process) => (
                                    <option key={process.id} value={process.id}>
                                        {process.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm text-slate-600">
                                Minimum Staff Required
                            </label>
                            <input
                                type="number"
                                min="1"
                                className={input}
                                value={minimumStaff}
                                onChange={(e) => setMinimumStaff(e.target.value)}
                                required
                            />
                        </div>

                        <button
                            disabled={savingCombination || !activeBrands.length || !processes.length}
                            className={button}
                        >
                            {savingCombination
                                ? "Creating..."
                                : "Create Brand-Process"}
                        </button>
                    </form>
                </section>
            </div>

            <section className={card}>
                <h2 className="mb-4 font-semibold text-slate-800">
                    Existing Processes
                </h2>

                {loading ? (
                    <p className="text-sm text-slate-500">Loading...</p>
                ) : processes.length === 0 ? (
                    <p className="text-sm text-slate-500">
                        No processes created yet.
                    </p>
                ) : (
                    <div className="flex flex-wrap gap-2">
                        {processes.map((process) => (
                            <div
                                key={process.id}
                                className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                            >
                                <p className="font-medium text-slate-800">
                                    {process.name}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                    Process #{process.id}
                                </p>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <section className={card}>
                <h2 className="mb-4 font-semibold text-slate-800">
                    Brand-Process Configuration
                </h2>

                {loading ? (
                    <p className="text-sm text-slate-500">Loading...</p>
                ) : brandProcesses.length === 0 ? (
                    <p className="text-sm text-slate-500">
                        No brand-process combinations configured yet.
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-slate-500">
                                <tr>
                                    <th className="p-3">Brand</th>
                                    <th className="p-3">Process</th>
                                    <th className="p-3">Minimum Staff</th>
                                </tr>
                            </thead>
                            <tbody>
                                {brandProcesses.map((item) => (
                                    <tr
                                        key={item.id}
                                        className="border-b border-slate-100"
                                    >
                                        <td className="p-3 font-medium text-slate-800">
                                            {item.brandName}
                                        </td>
                                        <td className="p-3 text-slate-700">
                                            {item.processName}
                                        </td>
                                        <td className="p-3">
                                            <span className="rounded-full bg-indigo-50 px-3 py-1 font-medium text-indigo-700">
                                                {item.minimumStaff}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
};