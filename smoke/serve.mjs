import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const prefix = "/ShallWeMove/";
createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (!path.startsWith(prefix)) {
    res.writeHead(404).end();
    return;
  }
  const file = path.slice(prefix.length) || "index.html";
  try {
    const bytes = await readFile(new URL("../dist/" + file, import.meta.url));
    res.setHeader(
      "Content-Type",
      file.endsWith(".js")
        ? "text/javascript"
        : file.endsWith(".css")
          ? "text/css"
          : "text/html",
    );
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4173, "127.0.0.1");
