import { Show } from "@clerk/react";
import { Navigate } from "react-router-dom";

// Páginas autenticadas: visitante sem sessão vai para /login via React Router.
export default function Protected({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Show when="signed-in">{children}</Show>
      <Show when="signed-out">
        <Navigate to="/login" replace />
      </Show>
    </>
  );
}
