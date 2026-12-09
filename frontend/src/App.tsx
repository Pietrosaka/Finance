import { Routes, Route } from "react-router-dom";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import Protected from "@/components/ProtectedRoute";
import Layout from "@/components/Layout";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Cadastro from "@/pages/Cadastro";
import Dashboard from "@/pages/Dashboard";
import Transacoes from "@/pages/Transacoes";
import ContasCartoes from "@/pages/ContasCartoes";
import Planejamento from "@/pages/Planejamento";
import Relatorios from "@/pages/Relatorios";
import AssistenteIA from "@/pages/AssistenteIA";
import Perfil from "@/pages/Perfil";
import Admin from "@/pages/Admin";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <ClerkAuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login/*" element={<Login />} />
        <Route path="/cadastro/*" element={<Cadastro />} />
        <Route
          element={
            <Protected>
              <Layout />
            </Protected>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/transacoes" element={<Transacoes />} />
          <Route path="/contas-cartoes" element={<ContasCartoes />} />
          <Route path="/planejamento" element={<Planejamento />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/ia-assistente" element={<AssistenteIA />} />
          <Route path="/perfil" element={<Perfil />} />
          <Route path="/admin" element={<Admin />} />
        </Route>
        <Route path="*" element={<Landing />} />
      </Routes>
    </ClerkAuthProvider>
  );
}
