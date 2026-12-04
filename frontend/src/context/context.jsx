import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import api from "../utils/api";
import { useTheme } from "./ThemeContext";

const AppContext = createContext();

export const ContextProvider = ({ children }) => {
  const [internalActiveSection, setInternalActiveSection] = useState("Dashboard");
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const { setTheme } = useTheme();

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get("/api/notifications");
      if (res.data?.success) {
        setNotifications(res.data.notifications || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const getUser = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await api.get("/user/user-data");
      if (res.data?.success && res.data.userData) {
        setUser(res.data.userData);
        if (res.data.userData.themePreference) {
          const savedLocal = localStorage.getItem("ledgerly-theme");
          if (!savedLocal) setTheme(res.data.userData.themePreference);
        }
        fetchNotifications();
        return res.data.userData;
      }
      setUser(null);
      return null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [fetchNotifications, setTheme]);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore network failure during logout
    } finally {
      setUser(null);
      setNotifications([]);
    }
  }, []);

  useEffect(() => {
    getUser();
  }, [getUser]);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser((prev) => {
        if (prev) {
          toast.error("Your session expired. Please sign in again.", { id: "session-expired" });
        }
        return null;
      });
      setNotifications([]);
    };
    window.addEventListener("ledgerly:session-expired", handleSessionExpired);
    return () => window.removeEventListener("ledgerly:session-expired", handleSessionExpired);
  }, []);

  return (
    <AppContext.Provider
      value={{
        internalActiveSection,
        setInternalActiveSection,
        user,
        setUser,
        isLoading,
        getUser,
        logout,
        notifications,
        fetchNotifications,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAppContext = () => useContext(AppContext);
