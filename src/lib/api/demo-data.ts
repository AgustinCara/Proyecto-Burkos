import type { Category, Settings } from "../types";
import carta from "@/data/carta.json";

/**
 * Datos del modo demo. Salen de src/data/carta.json, que se genera con "npm run carta"
 * a partir de la carpeta /carta. No edites este archivo para cambiar la carta.
 */
export const CARTA_VERSION: string = carta.generated;

// En la demo el local arranca abierto, para poder probar a cualquier hora
export const DEMO_SETTINGS: Settings = { ...(carta.settings as unknown as Settings), status_mode: "open" };

export function demoMenu(): Category[] {
  return JSON.parse(JSON.stringify(carta.categories)) as Category[];
}
