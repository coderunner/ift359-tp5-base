import { error, flatMap, map, Result, value } from "./libs/result.js";

export type Decodeur<A> = (v: unknown) => Result<string, A>;

function estString(v: unknown): v is string {
  return typeof v === "string";
}

function estNumber(v: unknown): v is number {
  return typeof v === "number";
}

function estBoolean(v: unknown): v is boolean {
  return typeof v === "boolean";
}

function estObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function estTableau(v: unknown): v is unknown[] {
  return Array.isArray(v);
}

function aPropriete<K extends string>(
  obj: Record<string, unknown>,
  cle: K,
): obj is Record<K, unknown> {
  return cle in obj;
}

export const decodeString: Decodeur<string> = (v: unknown) => {
  if (!estString(v)) {
    return error("Pas une string");
  }
  return value(v);
};

export const decodeNumber: Decodeur<number> = (v: unknown) => {
  if (!estNumber(v)) {
    return error("Pas un number");
  }
  return value(v);
};

export const decodeBoolean: Decodeur<boolean> = (v: unknown) => {
  if (!estBoolean(v)) {
    return error("Pas un boolean");
  }
  return value(v);
};

export function decodeProp<A>(cle: string, dec: Decodeur<A>): Decodeur<A> {
  return (v: unknown) => {
    if (!estObject(v)) {
      return error("Pas un objet");
    }
    if (!aPropriete(v, cle)) {
      return error(`Clé ${cle} non présente`);
    }
    return dec(v[cle]);
  };
}

export function decodeTableau<A>(dec: Decodeur<A>): Decodeur<A[]> {
  return (v: unknown) => {
    if (!estTableau(v)) {
      return error("Pas un tableau");
    }
    return v.reduce<Result<string, A[]>>(
      (accRes, elem) =>
        flatMap(accRes, (acc) => map(dec(elem), (valide) => [...acc, valide])),
      value([]),
    );
  };
}

export function combiner<A, B, R>(
  decA: Decodeur<A>,
  decB: Decodeur<B>,
  f: (a: A, b: B) => R,
): Decodeur<R> {
  return (v: unknown) => {
    return flatMap(decA(v), (a) => map(decB(v), (b) => f(a, b)));
  };
}
