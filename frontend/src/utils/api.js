import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || "",
  withCredentials: true,
  timeout: 15000,
  headers: {
    "X-Requested-With": "XMLHttpRequest",
  },
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const originalRequest = error?.config;
    const url = String(originalRequest?.url || "");

    const skipRefresh =
      !originalRequest ||
      originalRequest._retry ||
      url.startsWith("/auth/") ||
      url === "/user/user-data";

    if (status === 401 && !skipRefresh) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = api.post("/auth/refresh").finally(() => {
            refreshPromise = null;
          });
        }
        await refreshPromise;
        return api(originalRequest);
      } catch {
        window.dispatchEvent(new CustomEvent("ledgerly:session-expired"));
      }
    }

    return Promise.reject(error);
  }
);

export const getApiErrorMessage = (err, fallback = "Something went wrong. Please try again.") => {
  if (err?.code === "ECONNABORTED") return "Request timed out. Please check your connection.";
  if (!err?.response && err?.message === "Network Error") {
    return "Network error. Please verify your connection and retry.";
  }
  return err?.response?.data?.message || err?.message || fallback;
};

export default api;
