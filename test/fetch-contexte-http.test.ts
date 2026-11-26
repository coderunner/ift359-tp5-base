import { describe, it, expect, vi, afterEach } from "vitest";
import {
  convertirEnRequestInit,
  convertirEnReponse,
  FetchHttp,
} from "../src/fetch-contexte-http.js";
import {
  ajouterEnTete,
  corpsJson,
  corpsTexte,
  corpsVide,
  parserUrl,
  requeteAvecCorps,
  requeteSansCorps,
  type UrlHttp,
} from "../src/http-client-api.js";
import * as Res from "../src/libs/result.js";
import * as Task from "../src/libs/task.js";

function creerUrlValide(urlStr: string): UrlHttp {
  const res = parserUrl(urlStr);
  if (Res.isError(res)) {
    throw new Error(`URL invalide dans le test: ${urlStr}`);
  }
  return res.value;
}

describe("Tests unitaires pour fetch-contexte-http", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("1.1 - convertirEnRequestInit", () => {
    it("convertit une requête GET sans corps ni en-têtes", () => {
      const url = creerUrlValide("https://api.exemple.com/profils");
      const req = requeteSansCorps("GET", url);

      const init = convertirEnRequestInit(req);

      expect(init.method).toBe("GET");
      expect(init.headers).toEqual({});
      expect(init.body).toBeUndefined();
    });

    it("conserve les en-têtes personnalisés d'une requête sans corps", () => {
      const url = creerUrlValide("https://api.exemple.com/profils");
      const req = ajouterEnTete(
        requeteSansCorps("DELETE", url),
        "Authorization",
        "Bearer token123",
      );

      const init = convertirEnRequestInit(req);

      expect(init.method).toBe("DELETE");
      expect(init.headers).toEqual({ Authorization: "Bearer token123" });
      expect(init.body).toBeUndefined();
    });

    it("convertit une requête POST avec corps vide sans ajouter de Content-Type ni de body", () => {
      const url = creerUrlValide("https://api.exemple.com/action");
      const req = requeteAvecCorps("POST", url, corpsVide());

      const init = convertirEnRequestInit(req);

      expect(init.method).toBe("POST");
      expect(init.headers).toEqual({});
      expect(init.body).toBeUndefined();
    });

    it("convertit une requête avec corps texte et ajoute automatiquement Content-Type: text/plain", () => {
      const url = creerUrlValide("https://api.exemple.com/notes");
      const req = requeteAvecCorps("POST", url, corpsTexte("Bonjour le monde"));

      const init = convertirEnRequestInit(req);

      expect(init.method).toBe("POST");
      expect(init.headers).toEqual({ "Content-Type": "text/plain" });
      expect(init.body).toBe("Bonjour le monde");
    });

    it("convertit une requête avec corps JSON (sérialisé) et ajoute automatiquement Content-Type: application/json", () => {
      const url = creerUrlValide("https://api.exemple.com/profils");
      const donnees = { nom: "Alice", actif: true };
      const req = requeteAvecCorps("PUT", url, corpsJson(donnees));

      const init = convertirEnRequestInit(req);

      expect(init.method).toBe("PUT");
      expect(init.headers).toEqual({ "Content-Type": "application/json" });
      expect(init.body).toBe(JSON.stringify(donnees));
    });

    it("préserve les autres en-têtes lors de l'ajout automatique de Content-Type", () => {
      const url = creerUrlValide("https://api.exemple.com/profils");
      const req = ajouterEnTete(
        requeteAvecCorps("PATCH", url, corpsJson({ nom: "Bob" })),
        "X-Trace-Id",
        "abc-123",
      );

      const init = convertirEnRequestInit(req);

      expect(init.headers).toEqual({
        "X-Trace-Id": "abc-123",
        "Content-Type": "application/json",
      });
    });

    it("n'écrase pas un en-tête Content-Type déjà présent (insensible à la casse)", () => {
      const url = creerUrlValide("https://api.exemple.com/profils");
      const req = ajouterEnTete(
        requeteAvecCorps("POST", url, corpsJson({ nom: "Alice" })),
        "content-type",
        "application/vnd.api+json",
      );

      const init = convertirEnRequestInit(req);

      expect(init.headers).toEqual({
        "content-type": "application/vnd.api+json",
      });
    });
  });

  describe("1.1 - convertirEnReponse", () => {
    it("convertit une Response fetch et son corps texte en objet Reponse", () => {
      const fetchResponse = new Response(null, {
        status: 201,
        statusText: "Created",
        headers: {
          "Content-Type": "application/json",
          "X-Custom": "valeur",
        },
      });

      const rep = convertirEnReponse(fetchResponse, '{"id":"1"}');

      expect(rep.statut).toBe(201);
      expect(rep.statutTexte).toBe("Created");
      expect(rep.corps).toBe('{"id":"1"}');
      expect(rep.entetes["content-type"]).toBe("application/json");
      expect(rep.entetes["x-custom"]).toBe("valeur");
    });
  });

  describe("1.3 - FetchHttp.executerTransport", () => {
    it("est paresseux (lazy) : n'appelle pas fetch tant que la Task n'est pas exécutée", () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const url = creerUrlValide("https://api.exemple.com/profils");
      const req = requeteSansCorps("GET", url);

      const tache = FetchHttp.executerTransport(req);

      expect(typeof tache).toBe("function");
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("exécute fetch avec l'URL sérialisée et retourne la Reponse encapsulée dans Task<Result>", async () => {
      const fausseResponse = new Response('{"id":"1","nom":"Alice"}', {
        status: 200,
        statusText: "OK",
        headers: { "Content-Type": "application/json" },
      });
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(fausseResponse);

      const url = creerUrlValide("https://api.exemple.com:8443/profils/1");
      const req = ajouterEnTete(
        requeteSansCorps("GET", url),
        "Accept",
        "application/json",
      );

      const tache = FetchHttp.executerTransport(req);
      const resultat = await Task.run(tache);

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy).toHaveBeenCalledWith(
        "https://api.exemple.com:8443/profils/1",
        {
          method: "GET",
          headers: { Accept: "application/json" },
        },
      );

      expect(Res.isValue(resultat)).toBe(true);
      if (Res.isValue(resultat)) {
        expect(resultat.value.statut).toBe(200);
        expect(resultat.value.statutTexte).toBe("OK");
        expect(resultat.value.corps).toBe('{"id":"1","nom":"Alice"}');
        expect(resultat.value.entetes["content-type"]).toBe("application/json");
      }
    });

    it("capture les erreurs réseau de fetch et les convertit en ErreurReseau", async () => {
      vi.spyOn(globalThis, "fetch").mockRejectedValue(
        new Error("Connexion refusée"),
      );

      const url = creerUrlValide("https://api.exemple.com/profils");
      const req = requeteSansCorps("GET", url);

      const resultat = await Task.run(FetchHttp.executerTransport(req));

      expect(Res.isError(resultat)).toBe(true);
      if (Res.isError(resultat)) {
        expect(resultat.error.code).toBe("ErreurReseau");
        if (resultat.error.code === "ErreurReseau") {
          expect(resultat.error.message).toContain("Connexion refusée");
        }
      }
    });

    it("capture les erreurs lors de la lecture du corps (response.text()) et les convertit en ErreurReseau", async () => {
      const fausseResponse = {
        status: 200,
        statusText: "OK",
        headers: new Headers(),
        text: () => Promise.reject(new Error("Flux interrompu")),
      } as unknown as Response;

      vi.spyOn(globalThis, "fetch").mockResolvedValue(fausseResponse);

      const url = creerUrlValide("https://api.exemple.com/profils");
      const req = requeteSansCorps("GET", url);

      const resultat = await Task.run(FetchHttp.executerTransport(req));

      expect(Res.isError(resultat)).toBe(true);
      if (Res.isError(resultat)) {
        expect(resultat.error.code).toBe("ErreurReseau");
        if (resultat.error.code === "ErreurReseau") {
          expect(resultat.error.message).toContain("Flux interrompu");
        }
      }
    });
  });
});
