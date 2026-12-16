import { createContext, useEffect, useState } from "react";

export const UserContext = createContext({});

export function UserContextProvider({ children }) {
  const [userInfo, setUserInfo] = useState(undefined);

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      let session = null;
      try {
        const response = await fetch("/api/v1/users/current-user", {
          credentials: "include",
          signal: controller.signal,
        });
        if (response.ok) session = await response.json();
      } catch {
        // Treat an unavailable session as signed out.
      }
      if (!controller.signal.aborted) {
        setUserInfo((current) => current === undefined ? session : current);
      }
    }

    restoreSession();
    return () => controller.abort();
  }, []);
  return (
    <UserContext.Provider value={{ userInfo, setUserInfo }}>
      {children}
    </UserContext.Provider>
  );
}
