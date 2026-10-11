import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { Redis } from "ioredis";
import { Queue } from "bullmq";
import { prisma } from "@poi/db";
import type { AccessTokenPayload, AuthUser, RefreshTokenPayload, UserRole } from "@poi/shared";
import { env } from "./config.js";

export const redis=new Redis(env.REDIS_URL,{maxRetriesPerRequest:null,lazyConnect:env.NODE_ENV==="test"});
let analysisQueue: Queue | undefined;
export function enqueueAnalysis(name:string,data:{roomId:string;userId:string},options:Parameters<Queue["add"]>[2]){
  analysisQueue ??= new Queue("session-analysis",{connection:redis as unknown as import("bullmq").ConnectionOptions});
  return analysisQueue.add(name,data,options);
}
export const sha256=(value:string)=>crypto.createHash("sha256").update(value).digest("hex");
export const randomToken=(bytes=32)=>crypto.randomBytes(bytes).toString("base64url");
export const signAccess=(user:AuthUser,sessionId:string)=>jwt.sign({sub:user.id,role:user.role,sessionId,type:"access"} satisfies AccessTokenPayload,env.JWT_ACCESS_SECRET,{expiresIn:"15m",issuer:"poi-api",audience:"poi-web"});
export const signRefresh=(payload:Omit<RefreshTokenPayload,"type">)=>jwt.sign({...payload,type:"refresh"} satisfies RefreshTokenPayload,env.JWT_REFRESH_SECRET,{expiresIn:"30d",issuer:"poi-api",audience:"poi-web"});
export const verifyAccess=(token:string)=>jwt.verify(token,env.JWT_ACCESS_SECRET,{issuer:"poi-api",audience:"poi-web"}) as AccessTokenPayload;
export const verifyRefresh=(token:string)=>jwt.verify(token,env.JWT_REFRESH_SECRET,{issuer:"poi-api",audience:"poi-web"}) as RefreshTokenPayload;
export const toAuthUser=(user:{id:string;name:string;email:string;role:UserRole;avatarUrl:string|null;identityVerifiedAt:Date|null;onboardingCompletedAt:Date|null}):AuthUser=>({id:user.id,name:user.name,email:user.email,role:user.role,avatarUrl:user.avatarUrl,verified:Boolean(user.identityVerifiedAt),onboarded:Boolean(user.onboardingCompletedAt)});
export async function createSession(user:AuthUser,meta:{ip?:string;userAgent?:string}){
  const familyId=crypto.randomUUID(); const id=crypto.randomUUID();
  const refresh=signRefresh({sub:user.id,sessionId:id,familyId});
  await prisma.authSession.create({data:{id,userId:user.id,familyId,tokenHash:sha256(refresh),ipAddress:meta.ip,userAgent:meta.userAgent,expiresAt:new Date(Date.now()+30*86400000)}});
  return {accessToken:signAccess(user,id),refreshToken:refresh};
}
export async function audit(actorId:string|undefined,action:string,entityType:string,entityId:string|undefined,metadata:unknown,ipAddress?:string){
  await prisma.auditLog.create({data:{actorId,action,entityType,entityId,metadata:metadata as object,ipAddress}}).catch(()=>undefined);
}
