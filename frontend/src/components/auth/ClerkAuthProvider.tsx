import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider, useAuth } from "@clerk/react";
import { ptBR } from "@clerk/localizations";
import { dark } from "@clerk/ui/themes";
import { setApiTokenGetter } from "@/lib/api";

// Brand Clerk here once: it styles sign-in, sign-up and the user menu (dark fintech theme).
const appearance = {
  theme: dark,
  variables: {
    colorPrimary: "#10B981",
    colorPrimaryForeground: "#022C22",
    colorBackground: "#0F172A",
    colorForeground: "#F8FAFC",
    colorInput: "#1E293B",
    colorInputForeground: "#F8FAFC",
    colorBorder: "#334155",
    borderRadius: "0.75rem",
    fontFamily: "'Plus Jakarta Sans Variable', sans-serif",
  },
  captcha: { theme: "dark" as const },
};

// Registra o getter do token de sessão para a camada de fetch (lib/api.ts).
function TokenBridge() {
  const { getToken } = useAuth();
  useEffect(() => {
    setApiTokenGetter(() => getToken());
  }, [getToken]);
  return null;
}

// Starts Clerk from the backend's runtime config, so production keys need no rebuild.
// Must render inside <BrowserRouter> so Clerk navigates without reloading.
export default function ClerkAuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<{ enabled: boolean; publishable_key: string; proxy_url: string } | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  // Retries while the backend restarts (e.g. right after provisioning): the app's
  // Clerk components crash if they ever render without <ClerkProvider>.
  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const res = await fetch("/api/clerk/config");
        const cfg = await res.json();
        if (cfg.enabled) return cancelled || setConfig(cfg);
      } catch {}
      if (cancelled) return;
      if (attempt >= 20) return setUnavailable(true);
      setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (unavailable)
    return (
      <p className="p-6 text-center text-slate-300">
        O login está indisponível neste momento. Atualize a página para tentar novamente.
      </p>
    );
  if (!config) return null;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      localization={ptBR}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/login"
      signUpUrl="/cadastro"
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
      afterSignOutUrl="/"
    >
      <TokenBridge />
      {children}
    </ClerkProvider>
  );
}
