import { Router } from "express";
import { prisma } from "@poi/db";
import { createChallengeSchema } from "@poi/shared";
import { allowRoles, requireAuth } from "../middleware.js";
export const challengesRouter=Router();
challengesRouter.get("/",async(req,res)=>{const data=await prisma.challenge.findMany({where:{endsAt:{gte:new Date()}},orderBy:{startsAt:"asc"},take:100});res.json({data,requestId:req.requestId});});
challengesRouter.post("/",requireAuth,allowRoles("COMPANY_ADMIN","MODERATOR","ADMIN"),async(req,res)=>{const input=createChallengeSchema.parse(req.body);const data=await prisma.challenge.create({data:{...input,startsAt:new Date(input.startsAt),endsAt:new Date(input.endsAt)}});res.status(201).json({data,requestId:req.requestId});});
challengesRouter.get("/rankings",async(req,res)=>{const period=String(req.query.period??"all");const now=new Date();const from=period==="weekly"?new Date(now.getTime()-7*86400000):period==="monthly"?new Date(now.getTime()-30*86400000):undefined;const snapshots=await prisma.metricSnapshot.groupBy({by:["userId"],where:from?{createdAt:{gte:from}}:{},_avg:{overall:true},_count:{_all:true},orderBy:{_avg:{overall:"desc"}},take:100});const users=await prisma.user.findMany({where:{id:{in:snapshots.map(s=>s.userId)}},select:{id:true,name:true,avatarUrl:true,country:true,university:true,globalScore:true}});const map=new Map(users.map(u=>[u.id,u]));res.json({data:snapshots.map((s,index)=>({rank:index+1,user:map.get(s.userId),score:s._avg.overall??0,sessions:s._count._all})),requestId:req.requestId});});
