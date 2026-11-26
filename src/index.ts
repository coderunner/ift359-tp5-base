import {
  creerPublicationAvecApiFluide,
  formatterResultat,
  obtenirPrixBitcoinAvecApiFluide,
  obtenirPrixBitcoinSansApiFluide,
} from "./scenarios.js";

// ============================================================================
// Exécution réelle sur le réseau avec FetchHttp (npm run dev)
// ============================================================================

console.log(
  "[GET sans API fluide]",
  formatterResultat(await obtenirPrixBitcoinSansApiFluide()),
);
console.log(
  "[GET avec API fluide]",
  formatterResultat(await obtenirPrixBitcoinAvecApiFluide()),
);
console.log(
  "[POST avec API fluide]",
  formatterResultat(
    await creerPublicationAvecApiFluide(
      "TP5 IFT359",
      "Monade Task et DSL fluide",
      1,
    ),
  ),
);
