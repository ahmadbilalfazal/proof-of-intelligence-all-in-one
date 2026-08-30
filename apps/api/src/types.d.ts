import type { AuthUser } from "@poi/shared";
declare global { namespace Express { interface Request { auth?: AuthUser & {sessionId:string}; requestId:string; } } }
export {};
