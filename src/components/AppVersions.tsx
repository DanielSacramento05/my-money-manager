import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function AppVersions() {
  const [backendVersion, setBackendVersion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    api.version()
      .then(({ version }) => {
        if (active) setBackendVersion(version);
      })
      .catch(() => {
        if (active) setBackendVersion(null);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      className="fixed bottom-2 left-2 z-50 flex gap-2 rounded-md border bg-card/90 px-2 py-1 font-mono text-[10px] text-muted-foreground shadow-sm backdrop-blur-sm"
      aria-label={`Frontend versão ${__APP_VERSION__}; backend versão ${backendVersion ?? "indisponível"}`}
    >
      <span>FE v{__APP_VERSION__}</span>
      <span aria-hidden="true">·</span>
      <span>BE {backendVersion ? `v${backendVersion}` : "indisponível"}</span>
    </div>
  );
}