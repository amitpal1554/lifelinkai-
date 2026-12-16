let backend;

module.exports = async function handler(req, res) {
  backend ??= import("../Backend/vercel-handler.js");
  const { default: handleRequest } = await backend;
  return handleRequest(req, res);
};
