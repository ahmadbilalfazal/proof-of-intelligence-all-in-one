import path from "node:path";
export const runtimes={
  javascript:{image:"node:22-alpine",filename:"main.js",command:["node","/workspace/main.js"]},
  typescript:{image:"denoland/deno:alpine-2.2.2",filename:"main.ts",command:["deno","run","--no-prompt","/workspace/main.ts"]},
  python:{image:"python:3.13-alpine",filename:"main.py",command:["python","/workspace/main.py"]},
  go:{image:"golang:1.24-alpine",filename:"main.go",command:["go","run","/workspace/main.go"]},
  rust:{image:"rust:1.85-alpine",filename:"main.rs",command:["sh","-lc","rustc /workspace/main.rs -o /tmp/main && /tmp/main"]},
  java:{image:"eclipse-temurin:21-jdk-alpine",filename:"Main.java",command:["sh","-lc","javac /workspace/Main.java -d /tmp && java -cp /tmp Main"]},
  cpp:{image:"gcc:14",filename:"main.cpp",command:["sh","-lc","g++ /workspace/main.cpp -O2 -o /tmp/main && /tmp/main"]}
} as const;
export type Language=keyof typeof runtimes;
export function safeWorkspacePath(root:string,requested:string){const portable=requested.replaceAll("\\","/");const segments=portable.split("/");if(!portable||portable.includes("\0")||path.posix.isAbsolute(portable)||path.win32.isAbsolute(requested)||segments.some(segment=>segment===".."))throw new Error("Invalid file path");const normalized=path.posix.normalize(portable);const target=path.resolve(root,normalized);if(target===root||!target.startsWith(`${root}${path.sep}`))throw new Error("Path escapes workspace");return target;}
