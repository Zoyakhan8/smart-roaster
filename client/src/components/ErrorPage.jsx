import { Link, useNavigate } from "react-router-dom";
import {
    FiAlertCircle,
    FiArrowLeft,
    FiGrid,
    FiCalendar,
} from "react-icons/fi";

export const ErrorPage = () => {
    const navigate = useNavigate();

    return (
        <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
            <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">

                {/* Error icon */}
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                    <FiAlertCircle size={32} />
                </div>

                {/* Error code */}
                <p className="mt-6 text-7xl font-bold tracking-tight text-blue-700">
                    404
                </p>

                <h1 className="mt-3 text-2xl font-bold text-slate-900">
                    Page not found
                </h1>

                <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-500">
                    The page you are looking for may have been moved,
                    deleted, or is no longer available.
                </p>

                {/* Navigation */}
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <Link
                        to="/"
                        className="flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-800"
                    >
                        <FiGrid size={16} />
                        Dashboard
                    </Link>

                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        <FiArrowLeft size={16} />
                        Go back
                    </button>
                </div>

                <Link
                    to="/roster"
                    className="mt-5 inline-flex items-center gap-2 text-sm text-blue-700 hover:underline"
                >
                    <FiCalendar size={15} />
                    Open monthly roster
                </Link>
            </div>
        </div>
    );
};

