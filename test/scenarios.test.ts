import { describe, it, expect } from "vitest";
import {
  creerPublicationAvecApiFluide,
  decodeurPublication,
  decodeurTickers,
  obtenirPrixBitcoinAvecApiFluide,
  obtenirPrixBitcoinSansApiFluide,
} from "../src/scenarios.js";
import {
  chemin,
  corps,
  jsonCorps,
  methode,
  serialiserUrl,
  url,
  ContexteHttp,
} from "../src/http-client-api.js";
import { reponseJson } from "../src/mock-contexte-http.js";
import * as Opt from "../src/libs/option.js";
import * as Res from "../src/libs/result.js";
import * as Task from "../src/libs/task.js";

describe("Tests unitaires pour les scénarios (scenarios.ts)", () => {
  describe("Décodeurs (decodeurTickers et decodeurPublication)", () => {
    it("decodeurTickers extrait le tableau 'data' et convertit 'price_usd' en nombre", () => {
      const payload = {
        data: [
          { id: "90", symbol: "BTC", price_usd: "95432.15" },
          { id: "80", symbol: "ETH", price_usd: "3120.50" },
        ],
      };

      const res = decodeurTickers(payload);
      expect(res).toEqual(
        Res.value([
          { symbol: "BTC", price: 95432.15 },
          { symbol: "ETH", price: 3120.5 },
        ]),
      );
    });

    it("decodeurPublication extrait id, title, body et userId", () => {
      const payload = {
        id: 101,
        title: "TP5 IFT359",
        body: "Monade Task et DSL fluide",
        userId: 1,
      };

      const res = decodeurPublication(payload);
      expect(res).toEqual(Res.value(payload));
    });
  });

  describe("Scénario 1 : Prix du Bitcoin (obtenirPrixBitcoinAvecApiFluide)", () => {
    it("retourne exactement le même résultat formaté que la version sans API fluide lorsque BTC est présent", async () => {
      const contexteCoinLore: ContexteHttp = {
        executerTransport: (req) => {
          expect(methode(req)).toBe("GET");
          expect(serialiserUrl(url(req))).toBe(
            "https://api.coinlore.net/api/tickers/",
          );

          return Task.pure(
            Res.value(
              reponseJson(200, "OK", {
                data: [
                  { symbol: "ETH", price_usd: "3100.00" },
                  { symbol: "BTC", price_usd: "97500.25" },
                ],
              }),
            ),
          );
        },
      };

      const resSansFluide =
        await obtenirPrixBitcoinSansApiFluide(contexteCoinLore);
      const resAvecFluide =
        await obtenirPrixBitcoinAvecApiFluide(contexteCoinLore);

      expect(resAvecFluide).toEqual(
        Res.value("Prix du Bitcoin : 97500.25 USD"),
      );
      expect(resAvecFluide).toEqual(resSansFluide);
    });

    it("retourne 'BitCoin non trouvé' si BTC est absent de la liste des tickers", async () => {
      const contexteSansBtc: ContexteHttp = {
        executerTransport: () =>
          Task.pure(
            Res.value(
              reponseJson(200, "OK", {
                data: [{ symbol: "ETH", price_usd: "3100.00" }],
              }),
            ),
          ),
      };

      const res = await obtenirPrixBitcoinAvecApiFluide(contexteSansBtc);
      expect(res).toEqual(Res.value("BitCoin non trouvé"));
    });
  });

  describe("Scénario 2 : Création de publication (creerPublicationAvecApiFluide)", () => {
    it("envoie une requête POST avec le corps JSON attendu et formate la publication créée", async () => {
      const contexteJsonPlaceholder: ContexteHttp = {
        executerTransport: (req) => {
          expect(methode(req)).toBe("POST");
          expect(serialiserUrl(url(req))).toBe(
            "https://jsonplaceholder.typicode.com/posts",
          );
          expect(chemin(url(req))).toBe("/posts");

          const optJson = Opt.flatMap(corps(req), jsonCorps);
          expect(optJson).toEqual(
            Opt.some({
              title: "TP5 IFT359",
              body: "Monade Task et DSL fluide",
              userId: 7,
            }),
          );

          return Task.pure(
            Res.value(
              reponseJson(201, "Created", {
                id: 101,
                title: "TP5 IFT359",
                body: "Monade Task et DSL fluide",
                userId: 7,
              }),
            ),
          );
        },
      };

      const res = await creerPublicationAvecApiFluide(
        "TP5 IFT359",
        "Monade Task et DSL fluide",
        7,
        contexteJsonPlaceholder,
      );

      expect(res).toEqual(Res.value('Publication créée (#101) : "TP5 IFT359"'));
    });
  });
});
