import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  Link,
  useLocation,
  useNavigate
} from "react-router-dom";

import {
  LayoutDashboard,
  PlusCircle,
  Layers,
  Scale,
  BookOpen,
  Cloud,
  IndianRupee,
  Activity,
  LogOut,
  LogIn
} from "lucide-react";

import Dashboard from "./pages/Dashboard";
import CreateScenario from "./pages/CreateScenario";
import ScenarioDetails from "./pages/ScenarioDetails";
import CostAnalysis from "./pages/CostAnalysis";
import Elasticity from "./pages/Elasticity";
import Login from "./pages/Login";
import { Scenarios, Compare, HowWeDecide } from "./pages/OtherPages";
import { getSession, logoutUser } from "./config/auth";

import "./App.css";
import "./styles/Dashboard.css";
import "./styles/OtherPages.css";

function WorkspaceLayout({ session, onLogout, children }) {
  const navigate = useNavigate();

  function handleLogout() {
    onLogout();
    navigate("/login", { replace: true });
  }

  return (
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
          {session?.name || "CloudWise Workspace"}
          <small>{session?.email || "ABES Cloud · Problem 2"}</small>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <span>Cloud Service-Model &amp; Cost Advisor</span>
          <div className="topbar-actions">
            <span className="user-label">
              {session?.role || "Admin"} · {session?.email}
            </span>
            <button
              type="button"
              className="logout-button"
              onClick={handleLogout}
              aria-label="Logout"
            >
              <LogOut size={15} />
              Logout
            </button>
          </div>
        </header>

        <div className="content-area">{children}</div>
      </main>
    </div>
  );
}

function RequireAuth({ session, onLogout, children }) {
  const location = useLocation();
  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return (
    <WorkspaceLayout session={session} onLogout={onLogout}>
      {children}
    </WorkspaceLayout>
  );
}

function PublicScenarioView({ session, onLogout }) {
  if (session) {
    return (
      <WorkspaceLayout session={session} onLogout={onLogout}>
        <ScenarioDetails />
      </WorkspaceLayout>
    );
  }
  return (
    <div className="public-report-shell">
      <header className="public-report-header">
        <Link className="public-brand" to="/login">
          <Cloud size={21} />
          <span>CloudWise</span>
        </Link>
        <Link className="public-login-link" to="/login">
          <LogIn size={14} />
          Admin Login
        </Link>
      </header>
      <div className="content-area">
        <ScenarioDetails />
      </div>
    </div>
  );
}

function App() {
  const [session, setSession] = useState(() => getSession());

  function handleLoginSuccess(newSession) {
    setSession(newSession);
  }

  function handleLogout() {
    logoutUser();
    setSession(null);
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={<Login onLoginSuccess={handleLoginSuccess} />}
        />

        {/* Public shareable report link remains accessible without login */}
        <Route
          path="/scenario/:id"
          element={
            <PublicScenarioView session={session} onLogout={handleLogout} />
          }
        />

        <Route
          path="/"
          element={
            <Navigate to={session ? "/dashboard" : "/login"} replace />
          }
        />

        <Route
          path="/dashboard"
          element={
            <RequireAuth session={session} onLogout={handleLogout}>
              <Dashboard />
            </RequireAuth>
          }
        />

        <Route
          path="/create-scenario"
          element={
            <RequireAuth session={session} onLogout={handleLogout}>
              <CreateScenario />
            </RequireAuth>
          }
        />

        <Route
          path="/cost-analysis"
          element={
            <RequireAuth session={session} onLogout={handleLogout}>
              <CostAnalysis />
            </RequireAuth>
          }
        />

        <Route
          path="/elasticity"
          element={
            <RequireAuth session={session} onLogout={handleLogout}>
              <Elasticity />
            </RequireAuth>
          }
        />

        <Route
          path="/scenarios"
          element={
            <RequireAuth session={session} onLogout={handleLogout}>
              <Scenarios />
            </RequireAuth>
          }
        />

        <Route
          path="/compare"
          element={
            <RequireAuth session={session} onLogout={handleLogout}>
              <Compare />
            </RequireAuth>
          }
        />

        <Route
          path="/how-we-decide"
          element={
            <RequireAuth session={session} onLogout={handleLogout}>
              <HowWeDecide />
            </RequireAuth>
          }
        />

        <Route
          path="*"
          element={
            <Navigate to={session ? "/dashboard" : "/login"} replace />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
