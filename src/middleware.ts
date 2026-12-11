import { NextResponse, type NextRequest } from "next/server";

/**
 * www.tusseguidores.cl → tusseguidores.cl con 301.
 *
 * Sin esto la misma página existe en dos dominios y Google reparte la fuerza
 * entre ambos. Ojo: solo funciona si el proxy (Coolify) también enruta el www
 * a esta app; hoy responde 503 antes de llegar aquí.
 */
export function middleware(req: NextRequest) {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  if (host.startsWith("www.")) {
    const url = new URL(req.nextUrl.pathname + req.nextUrl.search, `https://${host.slice(4)}`);
    return NextResponse.redirect(url, 301);
  }
  return NextResponse.next();
}

export const config = {
  // Ni los estáticos ni la API: la redirección es para páginas.
  matcher: ["/((?!_next/|api/|favicon|icon\\.svg).*)"],
};
