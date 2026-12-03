import { DEMO } from "../env";
import { demoApi } from "./demo";
import { supabaseApi } from "./supabase";
import type { Api } from "./types";

export type { Api, OrderPayload } from "./types";
export { resetDemo } from "./demo";

let instance: Api | null = null;

/** Solo para componentes del navegador ("use client") */
export function getApi(): Api {
  if (!instance) instance = DEMO ? demoApi() : supabaseApi();
  return instance;
}
