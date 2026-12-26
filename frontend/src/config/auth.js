/**
 * Demo authentication config for CloudWise.
 *
 * NOTE: Client-side demo gate for the hackathon evaluator flow.
 * Do not reuse hardcoded demo credentials for production authentication.
 */

const STORAGE_KEY = "cloudwise_session";

export const DEMO_ADMIN = {
  email: "admin@cloudwise.in",
  password: "admin123",
  name: "CloudWise Admin",
  role: "Admin"
};

export function getSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isAuthenticated() {
  return Boolean(getSession());
}

export function loginWithCredentials(email, password) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (!normalizedEmail || !rawPassword) {
    return {
      success: false,
      message: "Please enter both email and password."
    };
  }

  if (
    normalizedEmail === DEMO_ADMIN.email.toLowerCase() &&
    rawPassword === DEMO_ADMIN.password
  ) {
    const session = {
      email: DEMO_ADMIN.email,
      name: DEMO_ADMIN.name,
      role: DEMO_ADMIN.role,
      loggedInAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return { success: true, session };
  }

  return {
    success: false,
    message: "Invalid email or password. Use the demo admin account below to sign in."
  };
}

export function logoutUser() {
  localStorage.removeItem(STORAGE_KEY);
}
