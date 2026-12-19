import { useEffect, useRef, useState } from "react";
import { checkUsernameAvailable } from "../services/users";

const CHECK_DELAY_MS = 500;
const USERNAME_MIN_LENGTH = 2;

// Whether the name being typed is free: null (nothing to say yet), "checking", "available" or "taken".
export const useUsernameAvailability = (username) => {
  const [status, setStatus] = useState(null);
  const latestUsernameRef = useRef("");

  useEffect(() => {
    if (!username || username.length < USERNAME_MIN_LENGTH || /\s/.test(username)) {
      setStatus(null);
      return;
    }
    setStatus("checking");
    latestUsernameRef.current = username;
    const timer = setTimeout(async () => {
      const available = await checkUsernameAvailable(username);
      // An answer for a name already changed again says nothing about the one in the field.
      if (latestUsernameRef.current !== username) return;
      if (available === null) { setStatus(null); return; }
      setStatus(available ? "available" : "taken");
    }, CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [username]);

  return status;
};
