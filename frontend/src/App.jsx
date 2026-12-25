
import Dashboard from "./pages/Dashboard";
import "./App.css";
import "./styles/Dashboard.css";

import {
  LayoutDashboard,
  PlusCircle,
  Layers,
  Scale,
  BookOpen,
  Cloud
} from "lucide-react";

function App() {
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <Cloud size={25} />
          <span>CloudWise</span>
        </div>

        <p className="sidebar-label">WORKSPACE</p>

        <nav className="sidebar-nav">
          <a className="nav-link active" href="#">
            <LayoutDashboard size={18} />
            Dashboard
          </a>

          <a className="nav-link" href="#">
            <PlusCircle size={18} />
            Create scenario
          </a>

          <a className="nav-link" href="#">
            <Layers size={18} />
            Scenarios
          </a>

          <a className="nav-link" href="#">
            <Scale size={18} />
            Compare
          </a>

          <a className="nav-link" href="#">
            <BookOpen size={18} />
            How we decide
          </a>
        </nav>

        <div className="sidebar-footer">
          <span className="status-dot"></span>
          CloudWise Workspace
          <small>Cost intelligence platform</small>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <span>Cloud Cost Intelligence</span>
          <span className="user-label">My Workspace</span>
        </header>

        <div className="content-area">
          <Dashboard />
        </div>
      </main>
    </div>
  );
}

export default App;
