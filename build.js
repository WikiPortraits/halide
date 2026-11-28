// Builds dist/ from src/
// --serve also serves at http://localhost:8000
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

process.chdir(__dirname);

function build() {
  const index = fs.readFileSync("src/css/components.css", "utf8");
  const imports = index.matchAll(/^@import "(.+)" layer\(wp\);$/gm);
  const files = Array.from(imports, function (match) {
    return match[1];
  });
  for (const file of fs.readdirSync("src/css/components")) {
    if (file.endsWith(".css") && !files.includes("components/" + file)) {
      throw new Error(
        'src/css/components.css has no line @import "components/' +
          file +
          '" layer(wp);',
      );
    }
  }
  const parts = files.map(function (file) {
    return fs.readFileSync(path.join("src/css", file), "utf8").trim();
  });
  const rules = parts.join("\n\n").replace(/^(.)/gm, "  $1");

  fs.rmSync("dist", { recursive: true, force: true });
  fs.cpSync("src", "dist", { recursive: true });
  fs.rmSync("dist/css/components", { recursive: true });
  fs.writeFileSync(
    "dist/css/components.css",
    "@layer wp {\n" + rules + "\n}\n",
  );
}

build();

const contentTypes = {
  ".css": "text/css",
  ".html": "text/html",
  ".jpg": "image/jpeg",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
};

function serve(request, response) {
  const urlPath = decodeURIComponent(new URL(request.url, "http://x").pathname);
  let file = path.join(__dirname, urlPath);
  if (!file.startsWith(__dirname + path.sep)) {
    file = __dirname;
  }
  if (fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()) {
    file = path.join(file, "index.html");
  }

  fs.readFile(file, function (error, data) {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found");
      return;
    }
    const type = contentTypes[path.extname(file)] || "application/octet-stream";
    response.writeHead(200, { "Content-Type": type });
    response.end(data);
  });
}

if (process.argv.includes("--serve")) {
  fs.watch("src", { recursive: true }, function () {
    try {
      build();
    } catch (error) {
      console.error(error.message);
    }
  });

  http.createServer(serve).listen(8000, "localhost", function () {
    console.log("Serving at http://localhost:8000");
  });
}
