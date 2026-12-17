import { Suspense } from "react";
import { ClientDetailScreen } from "./ClientDetailScreen";

export default function ClientDetailPage() {
  return (
    <Suspense fallback={null}>
      <ClientDetailScreen />
    </Suspense>
  );
}
