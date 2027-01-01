/**
 * Dirección de la portada de un producto. Las dibujadas llevan el nivel para
 * que tres fichas del mismo servicio, una al lado de la otra, se distingan; una
 * foto subida desde el panel va tal cual.
 */
export function portadaDe(product: { image_url: string | null; level?: string | null }): string {
  const url = product.image_url || "/img/productos/generico.svg";
  return esPortadaDibujada(url) && product.level ? `${url}?n=${product.level}` : url;
}

function esPortadaDibujada(url: string | null | undefined): boolean {
  return !url || url.startsWith("/img/productos/");
}
