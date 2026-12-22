import { useEffect, useRef } from "react";
import { HomeScreen } from "../features/home/HomeScreen.tsx";
import { NutritionScreen } from "../features/nutrition/NutritionScreen.tsx";
import { RoutineScreen } from "../features/routine/RoutineScreen.tsx";
import { SettingsScreen } from "../features/settings/SettingsScreen.tsx";
import { TrainingScreen } from "../features/training/TrainingScreen.tsx";
import { useDayRollover } from "../features/nutrition/state.ts";
import { TabBar, type TabItem } from "../ui/index.ts";
import { IconGame, IconHome, IconNutrition, IconRoutine, IconTraining } from "../ui/icons.ts";
import { useRoute } from "./hooks.ts";
import { ErrorBoundary } from "./ErrorBoundary.tsx";
import { ScreenError } from "./ErrorScreens.tsx";
import { NotFoundScreen } from "./NotFoundScreen.tsx";
import { areaFor, documentTitle, hrefFor, tabFor, type RouteId } from "./router.ts";
import "./AppShell.css";
import { TrainingReminder } from "../features/training/TrainingReminder.tsx";
import { GameScreen } from "../features/game/GameScreen.tsx";
import { useGameDaysRollover } from "../features/game/useGame.ts";
import { useServices } from "./services.ts";
import { useRoutineSync } from "../features/routine/state.ts";

const TABS: readonly TabItem[] = [
  { id: "inicio", label: "Início", href: hrefFor("inicio"), icon: <IconHome />, area: "neutra" },
  { id: "alimentacao", label: "Alimentação", href: hrefFor("alimentacao"), icon: <IconNutrition />, area: "alimentacao" },
  { id: "treino", label: "Treino", href: hrefFor("treino"), icon: <IconTraining />, area: "treino" },
  { id: "rotina", label: "Rotina", href: hrefFor("rotina"), icon: <IconRoutine />, area: "rotina" },
  { id: "jogo", label: "Jogo", href: hrefFor("jogo"), icon: <IconGame />, area: "neutra" },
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
    case "jogo":
      return <GameScreen />;
    case "ajustes":
      return <SettingsScreen />;
    default:
      return <NotFoundScreen />;
  }
}

export function AppShell() {
  const route = useRoute();
  useDayRollover();
  useGameDaysRollover();
  useRoutineSync(useServices());
  const firstRender = useRef(true);

  // Cor da área da tela atual (rosa, verde, roxo ou neutra), herdada por folhas e avisos.
  useEffect(() => {
    document.documentElement.dataset.area = areaFor(route);
  }, [route]);

  useEffect(() => {
    if (location.hash.startsWith("#/jornada")) history.replaceState(history.state, "", hrefFor("inicio"));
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
      {/* Aviso do treino do dia (por cima, como notificação); um erro nele nunca derruba a tela. */}
      <ErrorBoundary source="tela" fallback={() => null}>
        <TrainingReminder />
      </ErrorBoundary>
      <TabBar items={TABS} activeId={tabFor(route)} />
    </div>
  );
}
