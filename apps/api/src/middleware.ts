import crypto from "node:crypto";
import type { ErrorRequestHandler, NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { prisma } from "@poi/db";
import type { UserRole } from "@poi/shared";
import { toAuthUser, verifyAccess } from "./lib.js";

export function requestContext(req:Request,res:Response,next:NextFunction){req.requestId=req.header("x-request-id")??crypto.randomUUID();res.setHeader("x-request-id",req.requestId);next();}
export async function requireAuth(req:Request,res:Response,next:NextFunction){
  try{
    const token=req.header("authorization")?.replace(/^Bearer\s+/i,""); if(!token)return res.status(401).json({error:{code:"UNAUTHORIZED",message:"Authentication is required"},requestId:req.requestId});
    const payload=verifyAccess(token); const session=await prisma.authSession.findFirst({where:{id:payload.sessionId,userId:payload.sub,revokedAt:null,expiresAt:{gt:new Date()}},include:{user:true}});
    if(!session)return res.status(401).json({error:{code:"SESSION_EXPIRED",message:"Your session is no longer active"},requestId:req.requestId});
    req.auth={...toAuthUser(session.user),sessionId:session.id}; next();
  }catch{return res.status(401).json({error:{code:"INVALID_TOKEN",message:"The access token is invalid or expired"},requestId:req.requestId});}
}
export const allowRoles=(...roles:UserRole[])=>(req:Request,res:Response,next:NextFunction)=>req.auth&&roles.includes(req.auth.role)?next():res.status(403).json({error:{code:"FORBIDDEN",message:"You do not have permission to perform this action"},requestId:req.requestId});
export const notFound=(req:Request,res:Response)=>res.status(404).json({error:{code:"NOT_FOUND",message:"Route not found"},requestId:req.requestId});
export const errorHandler:ErrorRequestHandler=(error,req,res,_next)=>{
  if(error instanceof ZodError)return res.status(400).json({error:{code:"VALIDATION_ERROR",message:"The request data is invalid",details:error.flatten()},requestId:req.requestId});
  console.error(error); return res.status(500).json({error:{code:"INTERNAL_ERROR",message:"An unexpected server error occurred"},requestId:req.requestId});
};
