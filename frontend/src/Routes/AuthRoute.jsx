import React from "react";
import { Navigate } from "react-router";
import { useAppContext } from "../context/context";

const AuthRoute = ({ children }) => {
  const { user, isLoading } = useAppContext();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFC] dark:bg-[#0B0D14]">
        <div className="w-8 h-8 rounded-full border-2 border-violet-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  return user ? <Navigate to="/dashboard" replace /> : children;
};

export default AuthRoute;