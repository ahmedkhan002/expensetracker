import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || "",
  withCredentials: true,
  timeout: 15000,
  headers: {
    "X-Requested-With": "XMLHttpRequest",
  },
});

export const getApiErrorMessage = (err, fallback = "Something went wrong. Please try again.") => {
  if (err?.code === "ECONNABORTED") return "Request timed out. Please check your connection.";
  if (!err?.response && err?.message === "Network Error") {
    return "Network error. Please verify your connection and retry.";
  }
  return err?.response?.data?.message || err?.message || fallback;
};

export default api;
