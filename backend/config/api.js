const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
export const API = `${API_BASE_URL}/api`;
export const API_ROOT = API_BASE_URL;
