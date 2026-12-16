let backend;
const routedPathParam = "__lifelinkai_path";

module.exports = async function handler(req, res) {
  const url = new URL(req.url, "http://localhost");

  // Vercel can pass either the original URL or the rewritten function URL.
  if (url.pathname === "/api" || url.pathname === "/api/index") {
    const path = url.searchParams.get(routedPathParam);
    if (!path || !/^[a-z\d_-]+(?:\/[a-z\d_-]+)*\/?$/i.test(path)) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "API route not found." }));
      return;
    }
    url.pathname = `/api/${path}`;
  }
  if (url.searchParams.has(routedPathParam)) {
    url.searchParams.delete(routedPathParam);
    req.url = url.pathname + url.search;
  }

  backend ??= import("../Backend/vercel-handler.js");
  const { default: handleRequest } = await backend;
  return handleRequest(req, res);
};
