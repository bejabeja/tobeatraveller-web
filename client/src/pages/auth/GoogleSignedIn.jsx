import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import Spinner from "../../components/spinner/Spinner";
import { finishGoogleSignIn } from "../../store/auth/authActions";
import { ownPagePath } from "../../utils/returnTo";

// Where Google sign-in lands: the session is already in its cookies, the account is what is left to load.
const GoogleSignedIn = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = ownPagePath(searchParams.get("to"));
  const startedRef = useRef(false);

  useEffect(() => {
    // Once: loading the account twice would also say welcome twice.
    if (startedRef.current) return;
    startedRef.current = true;
    dispatch(finishGoogleSignIn(
      () => navigate(returnTo, { replace: true }),
      () => navigate("/login", { replace: true }),
    ));
  }, [dispatch, navigate, returnTo]);

  return <Spinner />;
};

export default GoogleSignedIn;
