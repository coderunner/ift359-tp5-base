import { Decodeur } from "./decodeur.js";
import { assertNever } from "./libs/assert-never.js";
import { getOrElse, map as mapO, none, Option, some } from "./libs/option.js";
import {
  error,
  flatMap,
  map,
  mapError,
  Result,
  tryCatch,
  value,
} from "./libs/result.js";

export const moi = {
  nom: "???",
  cip: "???",
};

// METHODES
export type MethodeSansCorps = "GET" | "DELETE" | "HEAD";
export type MethodeAvecCorps = "POST" | "PUT" | "PATCH";
export type MethodeHttp = MethodeAvecCorps | MethodeSansCorps;

// CORPS
export type CorpsHttp =
  | { readonly type: "vide" }
  | { readonly type: "texte"; readonly texte: string }
  | { readonly type: "json"; readonly contenu: unknown };

export function corpsVide(): CorpsHttp {
  return { type: "vide" };
}

export function corpsTexte(texte: string): CorpsHttp {
  return { type: "texte", texte };
}

export function corpsJson(contenu: unknown): CorpsHttp {
  return { type: "json", contenu };
}

export function texteCorps(corps: CorpsHttp): Option<string> {
  return corps.type === "texte" ? some(corps.texte) : none;
}

export function jsonCorps(corps: CorpsHttp): Option<unknown> {
  return corps.type === "json" ? some(corps.contenu) : none;
}

// EN-TETES
export type EnTetes = Readonly<Record<string, string>>;

export function ajouterEnTete(
  req: Requete,
  cle: string,
  valeur: string,
): Requete {
  return { ...req, entetes: { ...req.entetes, [cle]: valeur } };
}

// URL
declare const MarqueUrl: unique symbol;
export type UrlHttp = { readonly [MarqueUrl]: true };

interface InternalUrlHttp {
  readonly protocole: string;
  readonly domaine: string;
  readonly port: Option<string>;
  readonly chemin: string;
}

export function parserUrl(url: string): Result<ErreurValidation, UrlHttp> {
  const resUrl = tryCatch<ErreurValidation, URL>(
    () => {
      return new URL(url);
    },
    () => ({
      code: "UrlInvalide",
      url: url,
      raison: "Format d'URL syntaxiquement invalide",
    }),
  );
  const resValidation = flatMap(resUrl, (u) =>
    u.protocol !== "http:" && u.protocol !== "https:"
      ? error({ code: "ProtocoleInvalide", url })
      : value(u),
  );

  return map(
    resValidation,
    (validUrl) =>
      ({
        protocole: validUrl.protocol.slice(0, -1),
        chemin: validUrl.pathname,
        domaine: validUrl.hostname,
        port: validUrl.port === "" ? none : some(validUrl.port),
      }) as InternalUrlHttp as unknown as UrlHttp,
  );
}

export function serialiserUrl(urlHttp: UrlHttp): string {
  const internalUrl = urlHttp as unknown as InternalUrlHttp;
  const base = `${internalUrl.protocole}://${internalUrl.domaine}`;
  const portStr = getOrElse(
    mapO(internalUrl.port, (p) => `:${p}`),
    () => "",
  );
  const cheminStr = internalUrl.chemin;

  return `${base}${portStr}${cheminStr}`;
}

export function protocole(url: UrlHttp): string {
  return (url as unknown as InternalUrlHttp).protocole;
}

export function domaine(url: UrlHttp): string {
  return (url as unknown as InternalUrlHttp).domaine;
}

export function port(url: UrlHttp): Option<string> {
  return (url as unknown as InternalUrlHttp).port;
}

export function chemin(url: UrlHttp): string {
  return (url as unknown as InternalUrlHttp).chemin;
}

// REQUETES
export type RequeteSansCorps = {
  readonly methode: MethodeSansCorps;
  readonly url: UrlHttp;
  readonly entetes: EnTetes;
};

export type RequeteAvecCorps = {
  readonly methode: MethodeAvecCorps;
  readonly url: UrlHttp;
  readonly entetes: EnTetes;
  readonly corps: CorpsHttp;
};

export type Requete = RequeteSansCorps | RequeteAvecCorps;

export function requeteSansCorps(
  methode: MethodeSansCorps,
  url: UrlHttp,
): RequeteSansCorps {
  return { methode, url, entetes: {} };
}

export function requeteAvecCorps(
  methode: MethodeAvecCorps,
  url: UrlHttp,
  corps: CorpsHttp,
): RequeteAvecCorps {
  return { methode, url, entetes: {}, corps };
}

export function methode(req: Requete): MethodeHttp {
  return req.methode;
}

export function url(req: Requete): UrlHttp {
  return req.url;
}

export function entetes(req: Requete): EnTetes {
  return req.entetes;
}

export function corps(req: Requete): Option<CorpsHttp> {
  return "corps" in req ? some(req.corps) : none;
}

export function aCorps(req: Requete): req is RequeteAvecCorps {
  return "corps" in req;
}

// REPONSE
export interface Reponse {
  readonly statut: number;
  readonly statutTexte: string;
  readonly entetes: EnTetes;
  readonly corps: string;
}

export type CategorieStatut =
  | { readonly categorie: "succes"; readonly code: number }
  | { readonly categorie: "erreur-client"; readonly code: number }
  | { readonly categorie: "erreur-serveur"; readonly code: number }
  | { readonly categorie: "autre"; readonly code: number };

export function categoriserStatut(code: number): CategorieStatut {
  if (code >= 200 && code < 300) return { categorie: "succes", code };
  if (code >= 400 && code < 500) return { categorie: "erreur-client", code };
  if (code >= 500 && code < 600) return { categorie: "erreur-serveur", code };
  return { categorie: "autre", code };
}

// ERREURS
export type ErreurValidation =
  | { readonly code: "ProtocoleInvalide"; readonly url: string }
  | {
      readonly code: "UrlInvalide";
      readonly url: string;
      readonly raison: string;
    };

export type ErreurExecution =
  | {
      readonly code: "ErreurClient";
      readonly statut: number;
      readonly reponse: Reponse;
    } // 4xx
  | {
      readonly code: "ErreurServeur";
      readonly statut: number;
      readonly reponse: Reponse;
    } // 5xx
  | { readonly code: "ErreurInatendue"; readonly message: string }
  | {
      readonly code: "ErreurDecodage";
      readonly message: string;
      readonly corps: string;
    }
  | { readonly code: "ErreurReseau"; readonly message: string };

export type ErreurHttp = ErreurValidation | ErreurExecution;

// Interface à implémenter pour simuler la requête
export interface ContexteHttp {
  readonly executerTransport: (requete: Requete) => Reponse;
}

export function analyserReponse(
  rep: Reponse,
): Result<ErreurExecution, Reponse> {
  const categorie = categoriserStatut(rep.statut).categorie;
  switch (categorie) {
    case "succes":
      return value(rep);
    case "erreur-client":
      return error({ code: "ErreurClient", statut: rep.statut, reponse: rep });
    case "erreur-serveur":
      return error({ code: "ErreurServeur", statut: rep.statut, reponse: rep });
    case "autre":
      return error({ code: "ErreurInatendue", message: rep.statutTexte });
    default:
      assertNever(categorie);
  }
}

export type ConfigDecodeurs<T> = Partial<
  Record<"json" | "texte" | "vide", Decodeur<T>>
>;

/**
 * Décode la réponse HTTP en fonction de ses en-têtes (Content-Type / Content-Length).
 */
export function decoderReponse<T>(
  rep: Reponse,
  configDecodeurs: ConfigDecodeurs<T>,
): Result<ErreurExecution, T> {
  const len = rep.entetes["content-length"] ?? rep.entetes["Content-Length"];
  if (len === "0" || rep.corps.trim().length === 0) {
    const decodeur = configDecodeurs["vide"];
    if (!decodeur) {
      return error({
        code: "ErreurDecodage",
        message: "Aucun décodeur pour corps vide",
        corps: rep.corps,
      });
    }

    return mapError(decodeur(undefined), (e) => ({
      code: "ErreurDecodage",
      message: e,
      corps: rep.corps,
    }));
  }

  const typeContenu =
    rep.entetes["content-type"] ?? rep.entetes["Content-Type"] ?? "";
  const mime = typeContenu.split(";")[0].trim().toLowerCase();

  if (mime === "application/json") {
    const decodeur = configDecodeurs["json"];
    if (!decodeur) {
      return error({
        code: "ErreurDecodage",
        message: "Aucun décodeur pour corps JSON",
        corps: rep.corps,
      });
    }

    const resParse = tryCatch(
      () => JSON.parse(rep.corps),
      (e) => String(e),
    );

    return mapError<string, ErreurExecution, T>(
      flatMap(resParse, (json) => decodeur(json)),
      (e) => ({
        code: "ErreurDecodage",
        message: e,
        corps: rep.corps,
      }),
    );
  }

  if (mime.startsWith("text/")) {
    const decodeur = configDecodeurs["texte"];
    if (!decodeur) {
      return error({
        code: "ErreurDecodage",
        message: "Aucun décodeur pour corps texte",
        corps: rep.corps,
      });
    }

    return mapError(decodeur(rep.corps), (e) => ({
      code: "ErreurDecodage",
      message: e,
      corps: rep.corps,
    }));
  }

  return error({
    code: "ErreurInatendue",
    message: "Type de contenu non supporté",
  });
}

/**
 * Exécute la requete (via le contexte), analyse la réponse, puis décode le corps.
 * @param contexte: implémentation du contexte HTTP qui exécute la requête
 * @param requete: requête HTTP
 * @param configDecodeurs: la suite de décodeurs à utiliser selon le contenu de la réponse
 * @returns un Result: une erreur ou le contenu décodé
 */
export function executerRequete<T>(
  contexte: ContexteHttp,
  requete: Requete,
  configDecodeurs: ConfigDecodeurs<T>,
): Result<ErreurHttp, T> {
  return flatMap(
    analyserReponse(contexte.executerTransport(requete)),
    (reponse) => decoderReponse(reponse, configDecodeurs),
  );
}
