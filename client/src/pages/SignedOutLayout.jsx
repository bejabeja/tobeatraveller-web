import { useState } from "react";
import { useSelector } from "react-redux";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { selectIsAuthenticated } from "../store/auth/authSelectors";

// The pages to sign in or up are not for who already is. Only on arriving: once they sign in
// there, the page itself takes them back where they were.
const SignedOutLayout = () => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [wasSignedIn] = useState(isAuthenticated);
  const { state } = useLocation();

  return wasSignedIn && isAuthenticated ? <Navigate to={state?.redirectTo ?? "/"} replace /> : <Outlet />;
};

export default SignedOutLayout;
