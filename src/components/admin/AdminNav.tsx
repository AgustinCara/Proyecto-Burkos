"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import SignOutButton from "./SignOutButton";

const LINKS = [
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/menu", label: "Carta" },
  { href: "/admin/ajustes", label: "Ajustes" },
];

export default function AdminNav({ demo = false }: { demo?: boolean }) {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href}
          className={`rounded-full px-3 py-1.5 ${path.startsWith(l.href) ? "bg-ink text-bg" : "hover:bg-line"}`}>
          {l.label}
        </Link>
      ))}
      <a href="/" target="_blank" rel="noopener" className="rounded-full px-3 py-1.5 hover:bg-line">Ver tienda</a>
      {!demo && <SignOutButton compact />}
    </nav>
  );
}
