import { Outlet } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { Header } from "../components/Header";
export const DashboardLayout = () => (
    <div className="flex min-h-screen bg-slate-50">
        <Sidebar />

        <div className="min-w-0 flex-1">
            <Header />
            <main className="min-w-0 p-4 lg:p-6">
                <Outlet />
            </main>
        </div>
    </div>
);