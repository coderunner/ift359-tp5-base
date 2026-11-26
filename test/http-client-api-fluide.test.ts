import { describe, it, expect, vi } from "vitest";
import { httpGet, httpPost } from "../src/http-client-api-fluide.js";
import {
  combiner,
  decodeNumber,
  decodeProp,
  decodeString,
  decodeTableau,
  type Decodeur,
} from "../src/decodeur.js";
import {
  chemin,
  corps,
  entetes,
  jsonCorps,
  methode,
  url,
  type ContexteHttp,
  type Reponse,
  type Requete,
} from "../src/http-client-api.js";
import { mockContexteHttp, reponseJson } from "../src/mock-contexte-http.js";
import * as Opt from "../src/libs/option.js";
import * as Res from "../src/libs/result.js";
import * as Task from "../src/libs/task.js";

interface Profil {
  readonly id: string;
  readonly nom: string;
}

interface Commande {
  readonly id: string;
  readonly profilId: string;
  readonly description: string;
  readonly montant: number;
}

const decodeurProfil: Decodeur<Profil> = combiner(
  decodeProp("id", decodeString),
  decodeProp("nom", decodeString),
  (id, nom) => ({ id, nom }),
);

const decodeurCommande: Decodeur<Commande> = combiner(
  decodeProp("id", decodeString),
  combiner(
    decodeProp("profilId", decodeString),
    combiner(
      decodeProp("description", decodeString),
      decodeProp("montant", decodeNumber),
      (description, montant) => ({
        description,
        montant,
      }),
    ),
    (profilId, base) => ({ ...base, profilId }),
  ),
  (id, base) => ({ ...base, id }),
);

const decodeurListeProfils: Decodeur<readonly Profil[]> =
  decodeTableau(decodeurProfil);

describe("Tests unitaires pour l'API fluide (DSL HTTP)", () => {
  describe("Requêtes GET et décodage", () => {
    it("exécute un httpGet simple avec décodeur JSON", async () => {
      const res = await httpGet("https://api.domaine.com/commandes/CMD-2")
        .avecDecodeurJson(decodeurCommande)
        .executerAvec(mockContexteHttp)
        .executer();

      expect(Res.isValue(res)).toBe(true);
      if (Res.isValue(res)) {
        expect(res.value).toEqual({
          id: "CMD-2",
          profilId: "1",
          description: "Clavier mécanique",
          montant: 120.0,
        });
      }
    });

    it("exécute un httpGet avec décodeur texte", async () => {
      const contexteTexte: ContexteHttp = {
        executerTransport: () =>
          Task.pure(
            Res.value<Reponse>({
              statut: 200,
              statutTexte: "OK",
              entetes: { "content-type": "text/plain; charset=utf-8" },
              corps: "PONG",
            }),
          ),
      };

      const res = await httpGet("https://api.domaine.com/ping")
        .avecDecodeurTexte(decodeString)
        .executerAvec(contexteTexte)
        .executer();

      expect(res).toEqual(Res.value("PONG"));
    });
  });

  describe("Requêtes POST, en-têtes et corps JSON", () => {
    it("construit et exécute un httpPost avec corps JSON et en-têtes", async () => {
      const res = await httpPost("https://api.domaine.com/profils/1/commandes")
        .avecEntete("content-type", "application/json")
        .avecCorpsJson({ description: "Écran 27 pouces", montant: 299.99 })
        .avecDecodeurJson(decodeurCommande)
        .executerAvec(mockContexteHttp)
        .executer();

      expect(Res.isValue(res)).toBe(true);
      if (Res.isValue(res)) {
        expect(res.value.profilId).toBe("1");
        expect(res.value.description).toBe("Écran 27 pouces");
        expect(res.value.montant).toBe(299.99);
        expect(res.value.id).toMatch(/^CMD-/);
      }
    });

    it("transmet correctement tous les en-têtes et le corps au ContexteHttp", async () => {
      const requetesRecues: Requete[] = [];
      const contexteEspion: ContexteHttp = {
        executerTransport: (req) => {
          requetesRecues.push(req);
          return Task.pure(Res.value(reponseJson(200, "OK", { ok: true })));
        },
      };

      await httpPost("https://api.domaine.com/test")
        .avecEntete("X-Api-Key", "secret")
        .avecEntete("X-Client", "IFT359")
        .avecCorpsJson({ message: "allo" })
        .avecDecodeurJson(
          decodeProp("ok", (v) =>
            v === true ? Res.value(true) : Res.error("non"),
          ),
        )
        .executerAvec(contexteEspion)
        .executer();

      expect(requetesRecues).toHaveLength(1);
      const req = requetesRecues[0];
      expect(methode(req)).toBe("POST");
      expect(chemin(url(req))).toBe("/test");
      expect(entetes(req)).toEqual({
        "X-Api-Key": "secret",
        "X-Client": "IFT359",
      });
      expect(Opt.flatMap(corps(req), jsonCorps)).toEqual(
        Opt.some({ message: "allo" }),
      );
    });
  });

  describe("Transformations avec TacheHttp (transformerAvec)", () => {
    it("permet d'enchaîner plusieurs transformations pures sur le résultat décodé", async () => {
      const res = await httpGet("https://api.domaine.com/profils")
        .avecDecodeurJson(decodeurListeProfils)
        .executerAvec(mockContexteHttp)
        .transformerAvec((profils) => profils.map((p) => p.nom.toUpperCase()))
        .transformerAvec((noms) => noms.join(" & "))
        .executer();

      expect(res).toEqual(Res.value("ALICE & BOB"));
    });

    it("n'exécute pas les fonctions de transformation si la requête échoue", async () => {
      const transformationEspion = vi.fn((cmd: Commande) => cmd.description);

      const res = await httpGet("https://api.domaine.com/commandes/INEXISTANTE")
        .avecDecodeurJson(decodeurCommande)
        .executerAvec(mockContexteHttp)
        .transformerAvec(transformationEspion)
        .executer();

      expect(Res.isError(res)).toBe(true);
      expect(transformationEspion).not.toHaveBeenCalled();
    });
  });

  describe("Paresse (Task) et Immuabilité", () => {
    it("tache() retourne une Task paresseuse qui ne déclenche pas l'effet du transport avant Task.run() ou executer()", async () => {
      const effetReseauEspion = vi.fn();
      const contexteEspion: ContexteHttp = {
        executerTransport: (req) =>
          Task.suspendre(() => {
            effetReseauEspion(req);
            return Task.run(mockContexteHttp.executerTransport(req));
          }),
      };

      const tacheHttp = httpGet("https://api.domaine.com/profils")
        .avecDecodeurJson(decodeurListeProfils)
        .executerAvec(contexteEspion)
        .transformerAvec((profils) => profils.length);

      const tache = tacheHttp.tache();

      // La Task est construite, mais son effet asynchrone ne doit pas encore avoir été déclenché
      expect(effetReseauEspion).not.toHaveBeenCalled();

      const res = await Task.run(tache);
      expect(effetReseauEspion).toHaveBeenCalledTimes(1);
      expect(res).toEqual(Res.value(2));
    });

    it("garantit l'immuabilité lors de la réutilisation d'une instance HttpFluide ou TacheHttp", async () => {
      const requetesExecutees: Requete[] = [];
      const contexteEspion: ContexteHttp = {
        executerTransport: (req) =>
          Task.suspendre(() => {
            requetesExecutees.push(req);
            return Task.run(mockContexteHttp.executerTransport(req));
          }),
      };

      const baseReq = httpGet("https://api.domaine.com/profils").avecEntete(
        "X-Commun",
        "1",
      );

      // Création de deux branches distinctes à partir de baseReq
      const brancheA = baseReq
        .avecEntete("X-Branche", "A")
        .avecDecodeurJson(decodeurListeProfils);
      const brancheB = baseReq
        .avecEntete("X-Branche", "B")
        .avecDecodeurJson(decodeurListeProfils);

      const baseTacheHttp = brancheA.executerAvec(contexteEspion);
      const transNoms = baseTacheHttp.transformerAvec((p) =>
        p.map((x) => x.nom),
      );
      const transCompte = baseTacheHttp.transformerAvec((p) => p.length);

      const resNoms = await transNoms.executer();
      const resCompte = await transCompte.executer();
      await brancheB.executerAvec(contexteEspion).executer();

      expect(resNoms).toEqual(Res.value(["Alice", "Bob"]));
      expect(resCompte).toEqual(Res.value(2));

      // Vérifie que la branche A n'a pas été polluée par l'en-tête de la branche B
      expect(entetes(requetesExecutees[0])).toEqual({
        "X-Commun": "1",
        "X-Branche": "A",
      });
      expect(entetes(requetesExecutees[2])).toEqual({
        "X-Commun": "1",
        "X-Branche": "B",
      });
    });
  });

  describe("Gestion des erreurs dans le pipeline fluide", () => {
    it("court-circuite l'appel au transport et retourne UrlInvalide si l'URL est mal formée", async () => {
      const espionTransport = vi.fn(mockContexteHttp.executerTransport);
      const contexteEspion: ContexteHttp = {
        executerTransport: espionTransport,
      };

      const res = await httpGet("url-invalide")
        .avecEntete("X-Test", "1")
        .avecDecodeurJson(decodeurListeProfils)
        .executerAvec(contexteEspion)
        .transformerAvec((p) => p.length)
        .executer();

      expect(espionTransport).not.toHaveBeenCalled();
      expect(Res.isError(res)).toBe(true);
      if (Res.isError(res)) {
        expect(res.error.code).toBe("UrlInvalide");
      }
    });

    it("court-circuite l'appel au transport et retourne ProtocoleInvalide si le protocole n'est pas http/https", async () => {
      const espionTransport = vi.fn(mockContexteHttp.executerTransport);
      const contexteEspion: ContexteHttp = {
        executerTransport: espionTransport,
      };

      const res = await httpPost("ftp://api.domaine.com/profils")
        .avecCorpsJson({ nom: "Test" })
        .executerAvec(contexteEspion)
        .executer();

      expect(espionTransport).not.toHaveBeenCalled();
      expect(Res.isError(res)).toBe(true);
      if (Res.isError(res)) {
        expect(res.error.code).toBe("ProtocoleInvalide");
      }
    });

    it("retourne ErreurClient (404) lorsque la ressource est introuvable", async () => {
      const res = await httpGet("https://api.domaine.com/route-inconnue")
        .avecDecodeurJson(decodeurListeProfils)
        .executerAvec(mockContexteHttp)
        .executer();

      expect(Res.isError(res)).toBe(true);
      if (Res.isError(res)) {
        expect(res.error.code).toBe("ErreurClient");
        if (res.error.code === "ErreurClient") {
          expect(res.error.statut).toBe(404);
        }
      }
    });

    it("retourne ErreurDecodage si aucun décodeur n'a été configuré pour le type de réponse", async () => {
      const res = await httpGet("https://api.domaine.com/profils")
        .executerAvec(mockContexteHttp)
        .executer();

      expect(Res.isError(res)).toBe(true);
      if (Res.isError(res)) {
        expect(res.error.code).toBe("ErreurDecodage");
      }
    });

    it("retourne ErreurDecodage si le décodeur JSON échoue sur les données reçues", async () => {
      // On essaie de décoder une liste de profils avec le décodeur d'une commande unique
      const res = await httpGet("https://api.domaine.com/profils")
        .avecDecodeurJson(decodeurCommande)
        .executerAvec(mockContexteHttp)
        .executer();

      expect(Res.isError(res)).toBe(true);
      if (Res.isError(res)) {
        expect(res.error.code).toBe("ErreurDecodage");
      }
    });
  });
});
