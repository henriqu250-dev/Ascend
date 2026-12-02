// Acesso protegido a APIs do navegador que podem não existir ou ser bloqueadas
// (janela anônima do Firefox, frames isolados, políticas de privacidade). Nunca lança exceção.

type NavigatorLike = { serviceWorker?: ServiceWorkerContainer } | undefined;

/** Contêiner de service worker, ou null quando não existe ou o acesso é bloqueado. */
export function serviceWorkerContainer(nav: NavigatorLike = typeof navigator === "undefined" ? undefined : navigator): ServiceWorkerContainer | null {
  try {
    return nav?.serviceWorker ?? null;
  } catch {
    return null;
  }
}
