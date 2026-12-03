import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { DEMO } from "@/lib/env";

export async function middleware(request: NextRequest) {
  // En modo demo el panel no pide usuario
  if (DEMO) {
    if (request.nextUrl.pathname === "/admin/login") return NextResponse.redirect(new URL("/admin/pedidos", request.url));
    return NextResponse.next();
  }
  return updateSession(request);
}

export const config = {
  matcher: ["/admin/:path*"],
};
