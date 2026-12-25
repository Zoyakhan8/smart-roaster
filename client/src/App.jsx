import { createBrowserRouter, RouterProvider } from "react-router-dom"
import { MonthlyRoster } from "./pages/MonthlyRoster";
import { Dashboard } from "./pages/Dashboard";
import { Conflicts } from "./pages/Conflicts";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { Brands } from "./pages/Brands";
import { Processes } from "./pages/Processes";
import { ErrorPage } from "./components/ErrorPage";
import { Employees } from "./pages/Employees";
export const App=()=>{
  const router=createBrowserRouter([
    {
      path:"/",
      element:<DashboardLayout/>,
      errorElement:<ErrorPage/>,
      children:[
        {index:true,element:<Dashboard />},
        {path:"brands",element:<Brands/>},
        {path:"processes",element:<Processes/>},
        {path:"roster",element:<MonthlyRoster/>},
        {path:"employees",element:<Employees/>},
        {path:"conflicts",element:<Conflicts/>}
      ]
    }
  ])
  return <RouterProvider router={router} />;
}