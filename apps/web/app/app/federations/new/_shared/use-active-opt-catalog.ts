"use client";

import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../lib/option-file.api";
import {
  useOptCatalogLoader,
  useWizardOptCatalogContext,
  type WizardOptCatalogState,
} from "./wizard-opt-catalog-provider";

/**
 * Consome o catálogo OPT ativo compartilhado pelo `WizardOptCatalogProvider` no layout do Wizard (`A03-12`).
 * Quando montado isoladamente fora do layout (ex.: testes unitários), opera de forma autônoma com o mesmo loader.
 */
export function useActiveOptCatalog(
  initialCatalog?: OptionFileCatalogResponse,
): WizardOptCatalogState {
  const sharedContext = useWizardOptCatalogContext();
  const fallbackLoader = useOptCatalogLoader(
    initialCatalog ?? EMPTY_OPT_CATALOG,
    { enabled: !sharedContext },
  );

  return sharedContext ?? fallbackLoader;
}
