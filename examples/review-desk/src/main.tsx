import "./styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { VoidmixProvider } from "@voidmix/ui/ui/voidmix-provider";
import { Approvals } from "./features/approvals";
import { httpService } from "./features/service";
import type { Approval, Vote } from "./features/decisions";
const service = httpService<Approval[], Vote>("/api/travel");
function Desk() {
  const [page, open] = useState(location.hash.slice(1));
  useEffect(() => {
    const change = () => open(location.hash.slice(1));
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return (
    <VoidmixProvider>
      <main className="mx-auto grid max-w-3xl gap-6 px-5 py-12 text-foreground">
        <h1 className="text-2xl font-semibold">Travel desk</h1>
        <p>Trip expenses · EUR</p>
        <Approvals page={page} go={(p) => (location.hash = p)} service={service} />
      </main>
    </VoidmixProvider>
  );
}
createRoot(document.getElementById("root")!).render(<Desk />);
