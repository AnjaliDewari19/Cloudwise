import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  Cloud,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  AlertCircle
} from "lucide-react";
import {
  DEMO_ADMIN,
  isAuthenticated,
  loginWithCredentials
} from "../config/auth";
import "../styles/Login.css";

export default function Login({ onLoginSuccess }) {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from?.pathname || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  if (isAuthenticated()) {
    return <Navigate to={redirectPath} replace />;
  }

  function handleFillDemoAdmin() {
    setEmail(DEMO_ADMIN.email);
    setPassword(DEMO_ADMIN.password);
    setError("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const result = loginWithCredentials(email, password);
    if (!result.success) {
      setError(result.message);
      return;
    }

    if (onLoginSuccess) {
      onLoginSuccess(result.session);
    }
    navigate(redirectPath, { replace: true });
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="login-logo">
            <Cloud size={28} />
          </div>
          <h1>CloudWise</h1>
          <p>Sign in to your cloud cost advisor workspace</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="login-field">
            Email address
            <div className="login-input-wrap">
              <Mail className="login-input-icon" size={17} />
              <input
                type="email"
                placeholder="admin@cloudwise.in"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </label>

          <label className="login-field">
            Password
            <div className="login-input-wrap">
              <Lock className="login-input-icon" size={17} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="login-eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="login-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="login-submit-btn">
            <LogIn size={17} />
            Sign in
          </button>
        </form>

        <div className="login-divider">Demo Admin Access</div>

        <div className="demo-admin-box">
          <div className="demo-admin-header">
            <span className="demo-admin-title">
              <ShieldCheck size={15} />
              Admin Demo Account
            </span>
            <button
              type="button"
              className="demo-fill-btn"
              onClick={handleFillDemoAdmin}
            >
              Auto-fill
            </button>
          </div>

          <div className="demo-creds">
            <div>
              <span>Email</span>
              <code>{DEMO_ADMIN.email}</code>
            </div>
            <div>
              <span>Password</span>
              <code>{DEMO_ADMIN.password}</code>
            </div>
          </div>
        </div>

        <p className="login-footer">
          Demo login for evaluator access · No real account or card required
          <br />
          ABES Cloud Hackathon 2026 · Problem 2
        </p>
      </div>
    </div>
  );
}
