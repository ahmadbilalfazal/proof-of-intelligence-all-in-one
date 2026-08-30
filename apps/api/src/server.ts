import http from "node:http";
import { app } from "./app.js";
import { env } from "./config.js";
import { configureSocket } from "./socket.js";
import { prisma } from "@poi/db";
import { redis } from "./lib.js";
const server=http.createServer(app);configureSocket(server);server.listen(env.API_PORT,()=>console.log(`PoI API listening on http://localhost:${env.API_PORT}`));
async function shutdown(signal:string){console.log(`${signal} received, shutting down`);server.close(async()=>{await Promise.allSettled([prisma.$disconnect(),redis.quit()]);process.exit(0);});setTimeout(()=>process.exit(1),15_000).unref();}
process.on("SIGTERM",()=>void shutdown("SIGTERM"));process.on("SIGINT",()=>void shutdown("SIGINT"));
