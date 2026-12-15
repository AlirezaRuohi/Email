import { useState } from "react";
import { TelegraphLogin } from "./components/auth/TelegraphLogin";
import { InboxM01Page } from "./components/inbox/InboxM01Page";

export function App() {
  const [isNightShift, setIsNightShift] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const toggleNightShift = () => setIsNightShift((prev) => !prev);

  if (!isAuthenticated) {
    return (
      <TelegraphLogin
        isNightShift={isNightShift}
        onToggleNightShift={toggleNightShift}
        onLoginSuccess={() => setIsAuthenticated(true)}
      />
    );
  }

  return (
    <InboxM01Page
      isNightShift={isNightShift}
      onToggleNightShift={toggleNightShift}
      onLogout={() => setIsAuthenticated(false)}
    />
  );
}

export default App;