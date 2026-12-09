import http from "node:http";
import { PORT, SERVICE_NAME } from "./src/config.js";
import { routeRequest } from "./src/router.js";

const server = http.createServer((req, res) => {
  routeRequest(req, res).catch((err) => {
    res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "internal_server_error", message: err.message }));
  });
});

server.listen(PORT, () => {
  console.log(`${SERVICE_NAME} listening on http://localhost:${PORT}`);
});
