"use client";

import { useEffect, useState } from "react";
import { getApi } from "@/lib/api";
import type { Category, Settings } from "@/lib/types";
import Storefront from "./Storefront";

/** Tienda en modo demo: el menú se lee del navegador, así refleja lo que se edita en el panel */
export default function DemoHome() {
  const [data, setData] = useState<{ settings: Settings; categories: Category[]; isOpen: boolean } | null>(null);

  useEffect(() => {
    const api = getApi();
    Promise.all([api.getSettings(), api.getMenu(), api.isOpen()]).then(([settings, menu, isOpen]) => {
      const categories = menu
        .filter((c) => c.active)
        .map((c) => ({ ...c, products: c.products.filter((p) => p.active && p.product_variants.length > 0) }))
        .filter((c) => c.products.length > 0);
      setData({ settings, categories, isOpen });
    });
  }, []);

  if (!data) {
    return (
      <div aria-busy="true">
        <div className="h-44 bg-brand" />
        <div className="checker" />
        <div className="wrap grid gap-3 pt-8 [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="card h-36 animate-pulse" />)}
        </div>
      </div>
    );
  }
  return <Storefront settings={data.settings} categories={data.categories} isOpen={data.isOpen} />;
}
