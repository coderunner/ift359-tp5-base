import { Decodeur } from "./decodeur.js";
import { FetchHttp } from "./fetch-contexte-http.js";
import {
  ContexteHttp,
  ErreurHttp,
  executerRequete,
  parserUrl,
  requeteSansCorps,
} from "./http-client-api.js";
import * as Opt from "./libs/option.js";
import * as Res from "./libs/result.js";
import * as Task from "./libs/task.js";

// ============================================================================
// Scénario 1 : Récupérer le prix du Bitcoin via l'API publique CoinLore
// URL : https://api.coinlore.net/api/tickers/
//
// Format JSON retourné par l'API :
// {
//   "data": [
//     { "symbol": "BTC", "price_usd": "95000.50", ... },
//     { "symbol": "ETH", "price_usd": "3200.10", ... }
//   ]
// }

export interface Ticker {
  readonly symbol: string;
  readonly price: number;
}

/**
 * À FAIRE : Implémenter le décodeur pour extraire le tableau sous la propriété "data".
 * Chaque élément du tableau possède une propriété "symbol" (string) et "price_usd" (string)
 * qu'il faut convertir en nombre avec Number(...).
 */
export const decodeurTickers: Decodeur<Ticker[]> = null as unknown as Decodeur<
  Ticker[]
>;

export function trouverBitCoin(tickers: readonly Ticker[]): Opt.Option<Ticker> {
  return Opt.fromNullable(tickers.find((t) => t.symbol === "BTC"));
}

export function formatterValeur(valeur: Opt.Option<Ticker>): string {
  return Opt.matchOption(
    valeur,
    () => "BitCoin non trouvé",
    (btc) => `Prix du Bitcoin : ${btc.price} USD`,
  );
}

export function formatterResultat(
  resultat: Res.Result<ErreurHttp, string>,
): string {
  return Res.matchResult(
    resultat,
    (e) => `Erreur : ${JSON.stringify(e)}`,
    (message) => message,
  );
}

// ----------------------------------------------------------------------------
// Exemple sans l'API fluide.
// ----------------------------------------------------------------------------
export function obtenirPrixBitcoinSansApiFluide(
  contexte: ContexteHttp = FetchHttp,
): Promise<Res.Result<ErreurHttp, string>> {
  const url = parserUrl("https://api.coinlore.net/api/tickers/");
  const req = Res.map(url, (u) => requeteSansCorps("GET", u));

  const appel = Res.matchResult(
    req,
    (e) => Task.pure(Res.error<ErreurHttp, Ticker[]>(e)),
    (requete) => executerRequete(contexte, requete, { json: decodeurTickers }),
  );

  const pipeline = Task.map(appel, (res) => {
    const optBtc = Res.map(res, trouverBitCoin);
    return Res.map(optBtc, formatterValeur);
  });

  return Task.run(pipeline);
}

/**
 * À FAIRE : Réécrire la même requête que `obtenirPrixBitcoinSansApiFluide`, mais avec l'API fluide.
 * Utiliser `httpGet`, `avecDecodeurJson`, `executerAvec`, `transformerAvec` et `executer`.
 * Utiliser le ContexteHttp reçu dans les paramètres.
 */
export function obtenirPrixBitcoinAvecApiFluide(
  contexte: ContexteHttp = FetchHttp,
): Promise<Res.Result<ErreurHttp, string>> {
  // À faire
  return null as unknown as Promise<Res.Result<ErreurHttp, string>>;
}

// ============================================================================
// Scénario 2 : Créer une publication (POST) via l'API publique JSONPlaceholder
// URL : https://jsonplaceholder.typicode.com/posts
//
// Corps JSON à envoyer : { title, body, userId }
// Format JSON retourné (201 Created) : { id: 101, title: "...", body: "...", userId: 1 }

export interface Publication {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly userId: number;
}

/**
 * À FAIRE : Implémenter le décodeur pour un objet Publication
 * ayant les propriétés "id" (number), "title" (string), "body" (string) et "userId" (number).
 */
export const decodeurPublication: Decodeur<Publication> =
  null as unknown as Decodeur<Publication>;

/**
 * À FAIRE : Effectuer une requête POST sur "https://jsonplaceholder.typicode.com/posts"
 * à l'aide de `httpPost` et de l'API fluide:
 * 1. Envoyer le corps JSON `{ title, body, userId }` (valeurs reçues en paramètre)
 * 2. Décoder la réponse avec `decodeurPublication`
 * 3. Exécuter avec `contexte` (celui reçu dans les paramètres)
 * 4. Transformer la Publication obtenue en la chaîne :
 *    `Publication créée (#${pub.id}) : "${pub.title}"`
 */
export function creerPublicationAvecApiFluide(
  title: string,
  body: string,
  userId: number,
  contexte: ContexteHttp = FetchHttp,
): Promise<Res.Result<ErreurHttp, string>> {
  // À faire
  return null as unknown as Promise<Res.Result<ErreurHttp, string>>;
}
