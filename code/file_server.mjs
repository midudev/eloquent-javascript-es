import {createServer} from "node:http";

const methods = Object.create(null);

createServer((request, response) => {
  if (!["localhost:8000", "127.0.0.1:8000"].includes(request.headers.host)) {
    response.writeHead(403);
    return response.end();
  }
  let handler = methods[request.method] || notAllowed;
  handler(request).catch(error => {
    if (error.status != null) return error;
    return {body: "Error del servidor", status: 500};
  }).then(({body, status = 200, type = "text/plain"}) => {
    response.writeHead(status, {"Content-Type": type});
    if (body && body.pipe) body.on("error", () => response.destroy()).pipe(response);
    else response.end(body);
  });
}).listen(8000, "127.0.0.1");

async function notAllowed(request) {
  return {
    status: 405,
    body: `Método ${request.method} no permitido.`
  };
}

import {resolve, relative, sep} from "node:path";
import {lstat} from "node:fs/promises";

const baseDirectory = process.cwd();

async function urlPath(url) {
  let {pathname} = new URL(url, "http://d");
  let path = resolve(decodeURIComponent(pathname).slice(1));
  if (path != baseDirectory &&
      !path.startsWith(baseDirectory + sep)) {
    throw {status: 403, body: "Prohibido"};
  }
  let current = baseDirectory;
  for (let part of relative(baseDirectory, path).split(sep)) {
    current = resolve(current, part);
    try {
      if ((await lstat(current)).isSymbolicLink()) {
        throw {status: 403, body: "Enlace simbólico no permitido"};
      }
    } catch (error) {
      if (error.code == "ENOENT") break;
      throw error;
    }
  }
  return path;
}

import {createReadStream} from "node:fs";
import {stat, readdir} from "node:fs/promises";
import {lookup} from "mime-types";

methods.GET = async function(request) {
  let path = await urlPath(request.url);
  let stats;
  try {
    stats = await stat(path);
  } catch (error) {
    if (error.code != "ENOENT") throw error;
    else return {status: 404, body: "Archivo no encontrado"};
  }
  if (stats.isDirectory()) {
    return {body: (await readdir(path)).join("\n")};
  } else {
    return {body: createReadStream(path),
            type: lookup(path) || "application/octet-stream"};
  }
};

import {rmdir, unlink} from "node:fs/promises";

methods.DELETE = async function(request) {
  let path = await urlPath(request.url);
  let stats;
  try {
    stats = await stat(path);
  } catch (error) {
    if (error.code != "ENOENT") throw error;
    else return {status: 204};
  }
  if (stats.isDirectory()) await rmdir(path);
  else await unlink(path);
  return {status: 204};
};

import {createWriteStream} from "node:fs";

function pipeStream(from, to) {
  return new Promise((resolve, reject) => {
    from.on("error", reject);
    to.on("error", reject);
    to.on("finish", resolve);
    from.pipe(to);
  });
}

methods.PUT = async function(request) {
  let path = await urlPath(request.url);
  await pipeStream(request, createWriteStream(path));
  return {status: 204};
};

import {mkdir} from "node:fs/promises";

methods.MKCOL = async function(request) {
  let path = await urlPath(request.url);
  let stats;
  try {
    stats = await stat(path);
  } catch (error) {
    if (error.code != "ENOENT") throw error;
    await mkdir(path);
    return {status: 204};
  }
  if (stats.isDirectory()) return {status: 204};
  else return {status: 400, body: "No es un directorio"};
};
