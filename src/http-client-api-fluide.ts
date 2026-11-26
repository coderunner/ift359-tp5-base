import { Decodeur } from "./decodeur.js";
import { ContexteHttp, ErreurHttp } from "./http-client-api.js";
import * as Res from "./libs/result.js";
import * as Task from "./libs/task.js";

export interface HttpFluide<T> {
  avecEntete(cle: string, valeur: string): HttpFluide<T>;
  avecCorpsJson(corps: unknown): HttpFluide<T>;
  avecDecodeurJson<A>(decodeur: Decodeur<A>): HttpFluide<A>;
  avecDecodeurTexte<A>(decodeur: Decodeur<A>): HttpFluide<A>;
  executerAvec(contexte: ContexteHttp): TacheHttp<T>;
}

export interface TacheHttp<T> {
  transformerAvec<U>(f: (a: T) => U): TacheHttp<U>;
  tache(): Task.Task<Res.Result<ErreurHttp, T>>;
  executer(): Promise<Res.Result<ErreurHttp, T>>;
}

export function httpGet(url: string): HttpFluide<unknown> {
  // À faire
  return null as unknown as HttpFluide<unknown>;
}

export function httpPost(url: string): HttpFluide<unknown> {
  // À faire
  return null as unknown as HttpFluide<unknown>;
}
