import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { AdvisorGate } from "./components/layout/AdvisorGate";
import { AppShell } from "./components/layout/AppShell";
import { Skeleton } from "./components/ui/Skeleton";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Emails = lazy(() => import("./pages/Emails"));
const Properties = lazy(() => import("./pages/Properties"));
const PropertyDetail = lazy(() => import("./pages/PropertyDetail"));
const Calendar = lazy(() => import("./pages/Calendar"));
const Approvals = lazy(() => import("./pages/Approvals"));
const Monitoring = lazy(() => import("./pages/Monitoring"));
const RunDetail = lazy(() => import("./pages/RunDetail"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));

function PageFallback() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route
          element={
            <AdvisorGate>
              <AppShell />
            </AdvisorGate>
          }
        >
          {(
            [
              ["/", <Dashboard />],
              ["/emails", <Emails />],
              ["/biens", <Properties />],
              ["/biens/:id", <PropertyDetail />],
              ["/calendrier", <Calendar />],
              ["/validations", <Approvals />],
              ["/monitoring", <Monitoring />],
              ["/monitoring/:threadId/:index", <RunDetail />],
              ["/parametres", <Settings />],
              ["*", <NotFound />],
            ] as const
          ).map(([path, el]) => (
            <Route key={path} path={path} element={<Suspense fallback={<PageFallback />}>{el}</Suspense>} />
          ))}
        </Route>
      </Routes>
    </Suspense>
  );
}
