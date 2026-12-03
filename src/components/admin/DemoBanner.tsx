"use client";

import { useState } from "react";
import { resetDemo } from "@/lib/api";

export default function DemoBanner() {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="bg-accent-ink text-accent">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2 text-sm">
        <p className="font-semibold">
          Modo demo: el menú y los pedidos se guardan solo en este navegador. Abrí la tienda en otra pestaña para probar.
        </p>
        {confirm ? (
          <span className="flex items-center gap-2">
            <span>¿Borrar los cambios y los pedidos de prueba?</span>
            <button type="button" className="rounded-full bg-accent px-3 py-1 font-semibold text-accent-ink"
              onClick={() => { resetDemo(); window.location.reload(); }}>Sí, restablecer</button>
            <button type="button" className="rounded-full border border-accent/40 px-3 py-1 font-semibold" onClick={() => setConfirm(false)}>No</button>
          </span>
        ) : (
          <button type="button" className="rounded-full border border-accent/40 px-3 py-1 font-semibold" onClick={() => setConfirm(true)}>
            Restablecer demo
          </button>
        )}
      </div>
    </div>
  );
}
