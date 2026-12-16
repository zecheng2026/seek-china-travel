// Cloudflare Pages _redirects cannot match query strings.
export function onRequest({request,next}:{request:Request; next:()=>Promise<Response>}) {
  const url = new URL(request.url);
  if (!/^\/tour-destinations\/?$/.test(url.pathname)) return next();
  const slug = url.searchParams.get("multi") === "1" ? "multi-destination" : url.searchParams.get("slug");
  if (!slug || !/^[a-zA-Z0-9_-]+$/.test(slug)) return next();
  url.pathname = "/tour-destinations/" + slug;
  url.searchParams.delete("multi");
  url.searchParams.delete("slug");
  return Response.redirect(url.toString(), 301);
}
