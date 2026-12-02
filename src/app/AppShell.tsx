import { useEffect, useRef } from "react";
import { HomeScreen } from "../features/home/HomeScreen.tsx";
import { JourneyScreen } from "../features/journey/JourneyScreen.tsx";
import { NutritionScreen } from "../features/nutrition/NutritionScreen.tsx";
import { RoutineScreen } from "../features/routine/RoutineScreen.tsx";
import { SettingsScreen } from "../features/settings/SettingsScreen.tsx";
import { TrainingScreen } from "../features/training/TrainingScreen.tsx";
import { useDayRollover } from "../features/nutrition/state.ts";
import { TabBar, type TabItem } from "../ui/index.ts";
import { IconHome, IconJourney, IconNutrition, IconRoutine, IconTraining } from "../ui/icons.ts";
import { useRoute } from "./hooks.ts";
import { ErrorBoundary } from "./ErrorBoundary.tsx";
import { ScreenError } from "./ErrorScreens.tsx";
import { NotFoundScreen } from "./NotFoundScreen.tsx";
import { documentTitle, hrefFor, tabFor, type RouteId } from "./router.ts";
import "./AppShell.css";

const TABS: readonly TabItem[] = [
  { id: "inicio", label: "Início", href: hrefFor("inicio"), icon: <IconHome /> },
  { id: "alimentacao", label: "Alimentação", href: hrefFor("alimentacao"), icon: <IconNutrition /> },
  { id: "treino", label: "Treino", href: hrefFor("treino"), icon: <IconTraining /> },
  { id: "rotina", label: "Rotina", href: hrefFor("rotina"), icon: <IconRoutine /> },
  { id: "jornada", label: "Jornada", href: hrefFor("jornada"), icon: <IconJourney /> },
];

function Screen({ route }: { route: RouteId }) {
  switch (route) {
    case "inicio":
      return <HomeScreen />;
    case "alimentacao":
      return <NutritionScreen />;
    case "treino":
      return <TrainingScreen />;
    case "rotina":
      return <RoutineScreen />;
    case "jornada":
      return <JourneyScreen />;
    case "ajustes":
      return <SettingsScreen />;
    default:
      return <NotFoundScreen />;
  }
}

export function AppShell() {
  const route = useRoute();
  useDayRollover();
  const firstRender = useRef(true);

  useEffect(() => {
    document.title = documentTitle(route);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // Ao trocar de tela: volta ao topo e leva o foco ao título (anunciado por leitores de tela).
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, [route]);

  return (
    <div className="app">
      <main className="app-main">
        <div className="screen" key={route} data-route={route}>
          <ErrorBoundary source="tela" fallback={(e) => <ScreenError {...e} />}>
            <Screen route={route} />
          </ErrorBoundary>
        </div>
      </main>
      <TabBar items={TABS} activeId={tabFor(route)} />
    </div>
  );
}
