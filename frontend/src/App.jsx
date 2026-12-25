import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate
} from "react-router-dom";

import {
  LayoutDashboard,
  PlusCircle,
  Layers,
  Scale,
  BookOpen,
  Cloud,
  IndianRupee,
  Activity
} from "lucide-react";

import Dashboard from "./pages/Dashboard";
import CreateScenario from "./pages/CreateScenario";
import ScenarioDetails from "./pages/ScenarioDetails";
import CostAnalysis from "./pages/CostAnalysis";
import Elasticity from "./pages/Elasticity";
import { Scenarios, Compare, HowWeDecide } from "./pages/OtherPages";

import "./App.css";
import "./styles/Dashboard.css";
import "./styles/OtherPages.css";

function App() {
  return (
    <BrowserRouter>
      <div className="app-layout">
        <aside className="sidebar">
          <div className="brand">
            <Cloud size={25} />
            <span>CloudWise</span>
          </div>

          <p className="sidebar-label">WORKSPACE</p>

          <nav className="sidebar-nav">
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <LayoutDashboard size={18} />
              Dashboard
            </NavLink>

            <NavLink
              to="/create-scenario"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <PlusCircle size={18} />
              Create scenario
            </NavLink>

            <NavLink
              to="/cost-analysis"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <IndianRupee size={18} />
              Cost analysis
            </NavLink>

            <NavLink
              to="/elasticity"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <Activity size={18} />
              Elasticity simulator
            </NavLink>

            <NavLink
              to="/scenarios"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <Layers size={18} />
              Scenarios
            </NavLink>

            <NavLink
              to="/compare"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <Scale size={18} />
              Compare
            </NavLink>

            <NavLink
              to="/how-we-decide"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <BookOpen size={18} />
              How we decide
            </NavLink>
          </nav>

          <div className="sidebar-footer">
            <span className="status-dot"></span>
            CloudWise Workspace
            <small>ABES Cloud · Problem 2</small>
          </div>
        </aside>

        <main className="main-content">
          <header className="topbar">
            <span>Cloud Service-Model &amp; Cost Advisor</span>
            <span className="user-label">Simulated Pricing (INR)</span>
          </header>

          <div className="content-area">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/create-scenario" element={<CreateScenario />} />
              <Route path="/cost-analysis" element={<CostAnalysis />} />
              <Route path="/elasticity" element={<Elasticity />} />
              <Route path="/scenarios" element={<Scenarios />} />
              <Route path="/scenario/:id" element={<ScenarioDetails />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/how-we-decide" element={<HowWeDecide />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
