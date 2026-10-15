import {
  ApplicationStatus,
  AssessmentStatus,
  ChallengeDifficulty,
  JobStatus,
  ParticipantRole,
  ReportStatus,
  RoomStatus,
  RoomType,
  UserRole,
  VerificationStatus,
} from "@prisma/client";
import { hashSecret } from "./crypto.js";
import { prisma } from "./index.js";

const day = 86_400_000;
const ago = (days: number, hours = 0) => new Date(Date.now() - days * day - hours * 3_600_000);
const ahead = (days: number, hours = 0) => new Date(Date.now() + days * day + hours * 3_600_000);

const people = [
  { id:"demo-maya", email:"maya@poi.demo", name:"Maya Chen", role:UserRole.USER, headline:"AI systems engineer · Agent reliability", biography:"Builds dependable AI systems and explains complex failure modes with unusual clarity. Maya’s record combines rigorous experimentation with calm collaborative leadership.", country:"Singapore", university:"National University of Singapore", globalScore:94.2, skills:[["AI Systems",5],["Python",5],["Evaluation",5],["Distributed Systems",4],["Technical Leadership",4]] },
  { id:"demo-idris", email:"idris@poi.demo", name:"Idris Khan", role:UserRole.USER, headline:"Distributed systems engineer · Reliability", biography:"Works on high-throughput infrastructure, fault tolerance, and practical system design. Strongest when constraints are incomplete and tradeoffs must be made explicit.", country:"Pakistan", university:"NUST", globalScore:92.8, skills:[["System Design",5],["Go",5],["Kubernetes",4],["Databases",5],["Observability",4]] },
  { id:"demo-aisha", email:"aisha@poi.demo", name:"Aisha Rahman", role:UserRole.USER, headline:"Applied AI researcher · Multimodal reasoning", biography:"Researches multimodal reasoning and human-in-the-loop evaluation. Known for fast synthesis, precise questions, and evidence-first decision making.", country:"Pakistan", university:"LUMS", globalScore:91.6, skills:[["Machine Learning",5],["Research",5],["PyTorch",4],["Experiment Design",5],["Communication",4]] },
  { id:"demo-sofia", email:"sofia@poi.demo", name:"Sofia Alvarez", role:UserRole.USER, headline:"Product systems designer · Complex workflows", biography:"Designs high-stakes tools for technical teams. Her sessions show strong reframing ability, visual reasoning, and inclusive facilitation.", country:"Spain", university:"IED Barcelona", globalScore:90.9, skills:[["Product Design",5],["Systems Thinking",5],["Figma",5],["Research",4],["Facilitation",5]] },
  { id:"demo-noah", email:"noah@poi.demo", name:"Noah Williams", role:UserRole.USER, headline:"Data scientist · Decision intelligence", biography:"Turns ambiguous commercial questions into measurable models. Balances statistical discipline with the ability to communicate uncertainty to non-technical teams.", country:"United Kingdom", university:"Imperial College London", globalScore:89.7, skills:[["Data Science",5],["Statistics",5],["SQL",5],["Python",4],["Decision Science",4]] },
  { id:"demo-kenji", email:"kenji@poi.demo", name:"Kenji Sato", role:UserRole.USER, headline:"Security engineer · Adversarial systems", biography:"Threat-models products and infrastructure under pressure. Demonstrates disciplined debugging, strong hypothesis control, and concise technical communication.", country:"Japan", university:"University of Tokyo", globalScore:88.9, skills:[["Cybersecurity",5],["Threat Modeling",5],["Rust",4],["Cloud Security",4],["Incident Response",5]] },
  { id:"demo-lena", email:"lena@poi.demo", name:"Lena Hoffmann", role:UserRole.USER, headline:"Quantitative researcher · Optimization", biography:"Combines mathematical intuition with transparent derivations. Particularly strong in decomposing optimization problems and checking edge cases.", country:"Germany", university:"Technical University of Munich", globalScore:87.8, skills:[["Mathematics",5],["Optimization",5],["Probability",5],["Python",4],["Research",4]] },
  { id:"demo-omar", email:"omar@poi.demo", name:"Omar El-Sayed", role:UserRole.USER, headline:"Product strategist · Emerging markets", biography:"Works across product, business, and operations. His record highlights creative constraint navigation and confident stakeholder communication.", country:"Egypt", university:"American University in Cairo", globalScore:86.6, skills:[["Business Strategy",5],["Product",4],["Market Research",4],["Leadership",4],["Communication",5]] },
  { id:"demo-nora", email:"nora@poi.demo", name:"Nora Patel", role:UserRole.USER, headline:"Technical talent partner · Atlas Labs", biography:"Builds evidence-based technical hiring programs and live assessment experiences.", country:"United States", university:"Carnegie Mellon University", globalScore:78.4, skills:[["Technical Recruiting",5],["Assessment Design",5],["Talent Strategy",4]] },
  { id:"demo-alex", email:"alex@poi.demo", name:"Alex Morgan", role:UserRole.USER, headline:"VP Engineering · Atlas Labs", biography:"Leads engineering effectiveness and hiring systems for a fast-growing infrastructure company.", country:"United States", university:"Georgia Tech", globalScore:84.1, skills:[["Engineering Leadership",5],["System Design",4],["Hiring",5]] },
] as const;

const metricKeys = ["problemSolving","logicalThinking","creativity","leadership","communication","consistency","adaptability","accuracy","efficiency","learningSpeed","pressureHandling"] as const;
function metrics(overall:number, shift=0){
  const pattern=[2,3,-2,-4,1,0,-1,2,-2,1,-3];
  return Object.fromEntries(metricKeys.map((key,index)=>[key,Math.max(60,Math.min(99,overall+(pattern[index] ?? 0)+shift))])) as Record<(typeof metricKeys)[number],number>;
}

export async function seedDatabase(): Promise<void> {
  const adminPassword = await hashSecret(process.env.ADMIN_PASSWORD ?? "AdminPass123!");
  const demoPassword = await hashSecret("DemoPass123!");
  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@poi.local";
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name:"Jordan Vale", headline:"PoI demo operator · Intelligence network", biography:"Investor demonstration account with a populated performance record, network, reports, and company access.", location:"United States", country:"United States", industry:"Software & Technology", currentTitle:"Platform operator", currentCompany:"Proof", onboardingIntent:["BUILD_PROFILE","HIRE","REPRESENT_COMPANY"], onboardingCompletedAt:ago(180), university:"Stanford University", globalScore:88.4, identityVerifiedAt:ago(120), emailVerifiedAt:ago(180) },
    create: { email:adminEmail, name:"Jordan Vale", passwordHash:adminPassword, role:UserRole.ADMIN, headline:"PoI demo operator · Intelligence network", biography:"Investor demonstration account with a populated performance record, network, reports, and company access.", location:"United States", country:"United States", industry:"Software & Technology", currentTitle:"Platform operator", currentCompany:"Proof", onboardingIntent:["BUILD_PROFILE","HIRE","REPRESENT_COMPANY"], onboardingCompletedAt:ago(180), university:"Stanford University", globalScore:88.4, identityVerifiedAt:ago(120), emailVerifiedAt:ago(180) },
  });

  for (const person of people) {
    await prisma.user.upsert({
      where:{id:person.id},
      update:{name:person.name,email:person.email,role:person.role,headline:person.headline,biography:person.biography,location:person.country,country:person.country,industry:"General",currentTitle:person.headline.split("·")[0]?.trim()??person.headline,currentCompany:person.headline.includes("Atlas Labs")?"Atlas Labs":null,onboardingIntent:["BUILD_PROFILE","NETWORK"],onboardingCompletedAt:ago(160),university:person.university,globalScore:person.globalScore,identityVerifiedAt:person.id==="demo-omar"?null:ago(100),emailVerifiedAt:ago(160)},
      create:{id:person.id,email:person.email,name:person.name,passwordHash:demoPassword,role:person.role,headline:person.headline,biography:person.biography,location:person.country,country:person.country,industry:"General",currentTitle:person.headline.split("·")[0]?.trim()??person.headline,currentCompany:person.headline.includes("Atlas Labs")?"Atlas Labs":null,onboardingIntent:["BUILD_PROFILE","NETWORK"],onboardingCompletedAt:ago(160),university:person.university,globalScore:person.globalScore,identityVerifiedAt:person.id==="demo-omar"?null:ago(100),emailVerifiedAt:ago(160)},
    });
  }

  const badges=[
    {slug:"first-room",name:"First Proof",description:"Completed a first live intelligence session",icon:"sparkles"},
    {slug:"top-communicator",name:"Clear Communicator",description:"Reached a communication score above 85",icon:"message-circle"},
    {slug:"adaptive-thinker",name:"Adaptive Thinker",description:"Reached an adaptability score above 85",icon:"refresh-cw"},
    {slug:"systems-cartographer",name:"Systems Cartographer",description:"Mapped complex dependencies with exceptional clarity",icon:"network"},
    {slug:"calm-under-pressure",name:"Calm Under Pressure",description:"Maintained performance in a timed high-pressure room",icon:"timer"},
    {slug:"evidence-leader",name:"Evidence Leader",description:"Led a team toward a verifiable decision",icon:"badge-check"},
  ];
  for(const badge of badges) await prisma.badge.upsert({where:{slug:badge.slug},update:badge,create:badge});

  const skillNames=[...new Set(people.flatMap(p=>p.skills.map(s=>s[0])))];
  for(const name of skillNames) await prisma.skill.upsert({where:{name},update:{},create:{name}});
  const skillRows=await prisma.skill.findMany({where:{name:{in:skillNames}}});
  const skillMap=new Map(skillRows.map(s=>[s.name,s.id]));
  for(const person of people){
    for(const [name,level] of person.skills){const skillId=skillMap.get(name)!;await prisma.userSkill.upsert({where:{userId_skillId:{userId:person.id,skillId}},update:{level},create:{userId:person.id,skillId,level}})}
  }
  for(const [name,level] of [["Product Strategy",5],["Data Storytelling",4],["System Design",4]] as const){const skill=await prisma.skill.upsert({where:{name},update:{},create:{name}});await prisma.userSkill.upsert({where:{userId_skillId:{userId:admin.id,skillId:skill.id}},update:{level},create:{userId:admin.id,skillId:skill.id,level}})}

  const profiles=[
    {id:"exp-maya",userId:"demo-maya",company:"Cohere Systems",title:"Staff AI Systems Engineer",description:"Leads reliability and evaluation infrastructure for production agents. Built recovery-aware evaluation workflows used across production releases.",employmentType:"Full-time",location:"Singapore",startDate:ago(760),current:true},
    {id:"exp-idris",userId:"demo-idris",company:"CloudScale",title:"Senior Distributed Systems Engineer",description:"Owns multi-region rate limiting and control-plane reliability for latency-sensitive infrastructure.",employmentType:"Full-time",location:"Islamabad, Pakistan",startDate:ago(900),current:true},
    {id:"exp-aisha",userId:"demo-aisha",company:"Frontier Research Lab",title:"Applied Research Scientist",description:"Develops multimodal evaluation methods and human feedback studies for high-stakes reasoning systems.",employmentType:"Full-time",location:"Lahore, Pakistan",startDate:ago(620),current:true},
    {id:"exp-sofia",userId:"demo-sofia",company:"Forma Tools",title:"Principal Product Designer",description:"Designs collaborative products for engineering and operations teams, from research through shipped interaction systems.",employmentType:"Full-time",location:"Barcelona, Spain",startDate:ago(1050),current:true},
    {id:"exp-noah",userId:"demo-noah",company:"SignalWorks",title:"Lead Data Scientist",description:"Builds decision models for pricing, risk, and growth and translates uncertainty for executive teams.",employmentType:"Full-time",location:"London, United Kingdom",startDate:ago(820),current:true},
    {id:"exp-kenji",userId:"demo-kenji",company:"Aegis Cloud",title:"Security Engineer",description:"Leads adversarial reviews, threat modeling, and incident simulations across cloud infrastructure.",employmentType:"Full-time",location:"Tokyo, Japan",startDate:ago(700),current:true},
  ];
  for(const row of profiles) await prisma.experience.upsert({where:{id:row.id},update:row,create:row});
  for(const row of [
    {id:"edu-maya",userId:"demo-maya",institution:"National University of Singapore",degree:"MSc",field:"Computer Science",grade:"Distinction",activities:"AI safety reading group · Systems research",description:"Focused on distributed AI systems and evaluation.",startDate:ago(2200),endDate:ago(1500)},
    {id:"edu-idris",userId:"demo-idris",institution:"NUST",degree:"BS",field:"Computer Engineering",grade:"Magna Cum Laude",activities:"Systems society · Programming team",description:"Concentrated on distributed systems, operating systems, and networks.",startDate:ago(2500),endDate:ago(1100)},
    {id:"edu-aisha",userId:"demo-aisha",institution:"LUMS",degree:"MPhil",field:"Computer Science",grade:null,activities:"Machine learning research group",description:"Research in multimodal reasoning and human-in-the-loop evaluation.",startDate:ago(1800),endDate:ago(900)},
    {id:"edu-sofia",userId:"demo-sofia",institution:"IED Barcelona",degree:"MA",field:"Interaction Design",grade:null,activities:"Design systems studio",description:"Studied interaction systems for complex professional workflows.",startDate:ago(2400),endDate:ago(1600)},
  ]) await prisma.education.upsert({where:{id:row.id},update:row,create:row});
  for(const row of [
    {id:"project-maya",userId:"demo-maya",name:"TraceBench",subtitle:"Agent reliability evaluation harness",description:"Open evaluation harness for multi-step agent reliability and recovery behavior.",url:"https://example.com/tracebench",repoUrl:"https://github.com/example/tracebench",startDate:ago(420),endDate:null},
    {id:"project-idris",userId:"demo-idris",name:"QuorumGate",subtitle:"Distributed control plane",description:"A globally distributed rate-limit control plane with bounded inconsistency.",url:"https://example.com/quorumgate",repoUrl:"https://github.com/example/quorumgate",startDate:ago(500),endDate:null},
    {id:"project-sofia",userId:"demo-sofia",name:"Decision Canvas",subtitle:"Collaborative decision system",description:"A collaborative visual system for documenting high-stakes product decisions.",url:"https://example.com/decision-canvas",repoUrl:null,startDate:ago(360),endDate:ago(40)},
    {id:"project-noah",userId:"demo-noah",name:"Uncertainty Notes",subtitle:"Decision intelligence toolkit",description:"Decision-science toolkit for communicating model uncertainty to leadership.",url:"https://example.com/uncertainty",repoUrl:null,startDate:ago(300),endDate:null},
  ]) await prisma.project.upsert({where:{id:row.id},update:row,create:row});
  for(const row of [
    {id:"ach-maya",userId:"demo-maya",title:"Best Applied AI Paper",description:"Recognized for work on recovery-aware agent evaluation.",type:"AWARD",issuer:"Applied AI Systems Conference",credentialId:null,url:"https://example.com/awards/applied-ai",occurredAt:ago(120),expiresAt:null},
    {id:"ach-idris",userId:"demo-idris",title:"Global Reliability Award",description:"Led incident prevention work across three regions.",type:"AWARD",issuer:"CloudScale Engineering",credentialId:null,url:null,occurredAt:ago(210),expiresAt:null},
    {id:"ach-aisha",userId:"demo-aisha",title:"Young Researcher Fellowship",description:"Awarded for multimodal reasoning research.",type:"ACHIEVEMENT",issuer:"Frontier Research Foundation",credentialId:"FRF-2026-118",url:"https://example.com/fellowships",occurredAt:ago(340),expiresAt:null},
  ]) await prisma.achievement.upsert({where:{id:row.id},update:row,create:row});

  for(const row of [
    {id:"featured-maya-trace",userId:"demo-maya",type:"PROJECT",title:"TraceBench",description:"Recovery-aware agent evaluation work used to explain how I approach reliability.",url:"https://example.com/tracebench",referenceId:"project-maya",sortOrder:0},
    {id:"featured-maya-proof",userId:"demo-maya",type:"PROOF",title:"Agent recovery red-team",description:"Live evidence from a high-pressure recovery session.",url:null,referenceId:"room-live-agent",sortOrder:1},
    {id:"featured-idris-quorum",userId:"demo-idris",type:"PROJECT",title:"QuorumGate",description:"Distributed rate limiting with explicit consistency tradeoffs.",url:"https://example.com/quorumgate",referenceId:"project-idris",sortOrder:0},
    {id:"featured-sofia-canvas",userId:"demo-sofia",type:"PROJECT",title:"Decision Canvas",description:"A shipped collaboration system for complex product decisions.",url:"https://example.com/decision-canvas",referenceId:"project-sofia",sortOrder:0},
  ]) await prisma.featuredItem.upsert({where:{id:row.id},update:row,create:row});

  await prisma.user.update({
    where:{id:"demo-maya"},
    data:{
      openToWork:true,
      opportunityPreferences:{
        desiredRoles:["Staff AI Engineer","AI Reliability Lead"],
        locations:["Singapore","Remote"],
        workplaceTypes:["HYBRID","REMOTE"],
        employmentTypes:["FULL_TIME"],
        noticePeriod:"30 days",
        salaryMin:null,
        salaryCurrency:null,
      },
    },
  });
  await prisma.user.update({
    where:{id:"demo-idris"},
    data:{
      openToWork:true,
      opportunityPreferences:{
        desiredRoles:["Senior Distributed Systems Engineer","Platform Engineer"],
        locations:["Pakistan","Remote"],
        workplaceTypes:["REMOTE","HYBRID"],
        employmentTypes:["FULL_TIME","CONTRACT"],
        noticePeriod:"30 days",
        salaryMin:null,
        salaryCurrency:null,
      },
    },
  });

  const challenges=[
    {id:"seed-distributed-rate-limiter",title:"Distributed Rate Limiter",description:"Design and defend a globally distributed limiter with correctness, failure handling, fairness, and observability.",category:"System Design",difficulty:ChallengeDifficulty.ADVANCED,sponsoredBy:"Atlas Labs",days:18},
    {id:"seed-reasoning-under-uncertainty",title:"Reasoning Under Uncertainty",description:"Expose assumptions, update beliefs as evidence changes, and defend a constrained recommendation.",category:"Logic",difficulty:ChallengeDifficulty.INTERMEDIATE,sponsoredBy:null,days:10},
    {id:"seed-agent-recovery",title:"Self-Healing AI Agent",description:"Design an agent that detects silent failure, asks for help, and recovers without compounding risk.",category:"AI",difficulty:ChallengeDifficulty.EXPERT,sponsoredBy:"Cohere Systems",days:24},
    {id:"seed-zero-trust",title:"Zero-Trust Incident Room",description:"Threat-model a compromised internal service and coordinate containment under a 35-minute deadline.",category:"Cybersecurity",difficulty:ChallengeDifficulty.ADVANCED,sponsoredBy:"Aegis Cloud",days:14},
    {id:"seed-market-entry",title:"Market Entry Under Constraints",description:"Choose a launch market with incomplete data, conflicting incentives, and a fixed six-month runway.",category:"Business Strategy",difficulty:ChallengeDifficulty.INTERMEDIATE,sponsoredBy:"Northstar Ventures",days:20},
    {id:"seed-proof-geometry",title:"The Geometry of Proof",description:"Solve and explain a sequence of geometric invariants while adapting to counterexamples.",category:"Mathematics",difficulty:ChallengeDifficulty.EXPERT,sponsoredBy:null,days:30},
    {id:"seed-collab-debug",title:"Collaborative Production Debug",description:"Diagnose an intermittent production fault while narrating hypotheses and coordinating parallel investigation.",category:"Software Engineering",difficulty:ChallengeDifficulty.ADVANCED,sponsoredBy:"CloudScale",days:7},
    {id:"seed-design-trust",title:"Designing Trust in AI",description:"Create a transparent user experience for uncertain AI recommendations in a regulated workflow.",category:"Product Design",difficulty:ChallengeDifficulty.INTERMEDIATE,sponsoredBy:"Forma Tools",days:21},
  ];
  for(const c of challenges) { const { days, ...challenge } = c; await prisma.challenge.upsert({where:{id:c.id},update:{...challenge,startsAt:ago(2),endsAt:ahead(days)},create:{...challenge,startsAt:ago(2),endsAt:ahead(days)}}); }

  const rooms=[
    {id:"room-live-rate",title:"Global rate limiting: failure modes",description:"A live architecture review focused on fairness, regional partitions, and recovery semantics.",type:RoomType.INVITE_ONLY,status:RoomStatus.LIVE,hostId:"demo-nora",challengeId:"seed-distributed-rate-limiter",industry:"Software & Technology",workspacePreset:"SOFTWARE_ENGINEERING",enabledTools:["VIDEO","CHAT","NOTES","WHITEBOARD","CODE"],capacity:8,allowSpectators:false,startedAt:ago(0,1),endedAt:null},
    {id:"room-live-agent",title:"Agent recovery red-team",description:"Participants break and recover a tool-using agent while explaining evidence and intervention choices.",type:RoomType.INVITE_ONLY,status:RoomStatus.LIVE,hostId:"demo-alex",challengeId:"seed-agent-recovery",industry:"Research",workspacePreset:"RESEARCH",enabledTools:["VIDEO","CHAT","NOTES","WHITEBOARD","CODE"],capacity:10,allowSpectators:false,startedAt:ago(0,2),endedAt:null},
    {id:"room-live-design",title:"Trust interface critique",description:"A cross-functional critique of uncertainty, consent, and user control in an AI decision workflow.",type:RoomType.INVITE_ONLY,status:RoomStatus.LIVE,hostId:"demo-nora",challengeId:"seed-design-trust",industry:"Design",workspacePreset:"DESIGN_REVIEW",enabledTools:["VIDEO","CHAT","NOTES","WHITEBOARD"],capacity:6,allowSpectators:false,startedAt:ago(0,1),endedAt:null},
    {id:"room-scheduled-security",title:"Zero-trust incident simulation",description:"Timed incident command session with rotating leadership and hidden fault injection.",type:RoomType.INVITE_ONLY,status:RoomStatus.SCHEDULED,hostId:admin.id,challengeId:"seed-zero-trust",industry:"Cybersecurity",workspacePreset:"SOFTWARE_ENGINEERING",enabledTools:["VIDEO","CHAT","NOTES","WHITEBOARD","CODE"],capacity:12,allowSpectators:false,startedAt:ahead(1),endedAt:null},
    {id:"room-scheduled-math",title:"Proof sprint: invariants",description:"A collaborative mathematics session focused on concise derivations and counterexample handling.",type:RoomType.INVITE_ONLY,status:RoomStatus.SCHEDULED,hostId:admin.id,challengeId:"seed-proof-geometry",industry:"Mathematics",workspacePreset:"RESEARCH",enabledTools:["VIDEO","CHAT","NOTES","WHITEBOARD"],capacity:16,allowSpectators:false,startedAt:ahead(2),endedAt:null},
    {id:"room-completed-debug",title:"Production debug relay",description:"A completed debugging session with parallel investigation and shared hypothesis tracking.",type:RoomType.INVITE_ONLY,status:RoomStatus.COMPLETED,hostId:"demo-alex",challengeId:"seed-collab-debug",industry:"Software & Technology",workspacePreset:"SOFTWARE_ENGINEERING",enabledTools:["VIDEO","CHAT","NOTES","WHITEBOARD","CODE"],capacity:8,allowSpectators:false,startedAt:ago(4,2),endedAt:ago(4,1)},
    {id:"room-completed-strategy",title:"Emerging market launch decision",description:"A completed strategy session balancing runway, regulation, distribution, and competitive response.",type:RoomType.INVITE_ONLY,status:RoomStatus.COMPLETED,hostId:"demo-nora",challengeId:"seed-market-entry",industry:"Business & Consulting",workspacePreset:"BUSINESS_CASE",enabledTools:["VIDEO","CHAT","NOTES","WHITEBOARD"],capacity:7,allowSpectators:false,startedAt:ago(11,2),endedAt:ago(11,1)},
    {id:"room-completed-ai",title:"Multimodal evaluation design",description:"Research session comparing evaluation validity, cost, and human review burden.",type:RoomType.INVITE_ONLY,status:RoomStatus.COMPLETED,hostId:"demo-alex",challengeId:"seed-agent-recovery",industry:"Research",workspacePreset:"RESEARCH",enabledTools:["VIDEO","CHAT","NOTES","WHITEBOARD"],capacity:9,allowSpectators:false,startedAt:ago(19,2),endedAt:ago(19,1)},
  ];
  for(const room of rooms) await prisma.room.upsert({where:{id:room.id},update:room,create:room});

  const participants:Record<string,[string,ParticipantRole][]>={
    "room-live-rate":[["demo-nora",ParticipantRole.HOST]],
    "room-live-agent":[["demo-alex",ParticipantRole.HOST]],
    "room-live-design":[["demo-nora",ParticipantRole.HOST]],
    "room-scheduled-security":[[admin.id,ParticipantRole.HOST]],
    "room-scheduled-math":[[admin.id,ParticipantRole.HOST]],
    "room-completed-debug":[["demo-alex",ParticipantRole.HOST],[admin.id,ParticipantRole.PARTICIPANT],["demo-maya",ParticipantRole.PARTICIPANT],["demo-idris",ParticipantRole.PARTICIPANT],["demo-kenji",ParticipantRole.PARTICIPANT],["demo-noah",ParticipantRole.PARTICIPANT]],
    "room-completed-strategy":[["demo-nora",ParticipantRole.HOST],[admin.id,ParticipantRole.PARTICIPANT],["demo-sofia",ParticipantRole.MODERATOR],["demo-noah",ParticipantRole.PARTICIPANT]],
    "room-completed-ai":[["demo-alex",ParticipantRole.HOST],[admin.id,ParticipantRole.PARTICIPANT],["demo-aisha",ParticipantRole.PARTICIPANT],["demo-maya",ParticipantRole.MODERATOR],["demo-lena",ParticipantRole.PARTICIPANT]],
  };

  const seededActiveRoomIds = [
    "room-live-rate",
    "room-live-agent",
    "room-live-design",
    "room-scheduled-security",
    "room-scheduled-math",
  ];
  const normalDemoUsers = people.filter((person) => person.role === UserRole.USER);
  const normalDemoUserIds = normalDemoUsers.map((person) => person.id);
  const normalDemoEmails = normalDemoUsers.map((person) => person.email);

  await prisma.roomParticipant.deleteMany({
    where: {
      roomId: { in: seededActiveRoomIds },
      userId: { in: normalDemoUserIds },
    },
  });
  await prisma.roomInvitation.deleteMany({
    where: {
      roomId: { in: seededActiveRoomIds },
      email: { in: normalDemoEmails },
    },
  });

  for(const [roomId,rows] of Object.entries(participants)){
    const room=rooms.find(r=>r.id===roomId)!;
    const expectedUserIds=rows.map(([userId])=>userId);
    await prisma.roomParticipant.deleteMany({
      where: {
        roomId,
        userId: { notIn: expectedUserIds },
      },
    });
    for(const [userId,role] of rows) await prisma.roomParticipant.upsert({
      where:{roomId_userId:{roomId,userId}},
      update:{role,joinedAt:room.startedAt??ago(1),leftAt:room.status===RoomStatus.COMPLETED?room.endedAt:null,recordingConsent:true},
      create:{roomId,userId,role,joinedAt:room.startedAt??ago(1),leftAt:room.status===RoomStatus.COMPLETED?room.endedAt:null,recordingConsent:true}
    });
  }

  const scoreUsers=[{id:admin.id,score:88.4},...people.filter(p=>p.role===UserRole.USER).map(p=>({id:p.id,score:p.globalScore}))];
  for(const person of scoreUsers){for(const [index,shift] of [-5,-2,0].entries()){const overall=person.score+shift;const row={id:`metric-${person.id}-${index}`,userId:person.id,roomId:index===2?"room-completed-debug":index===1?"room-completed-strategy":"room-completed-ai",...metrics(overall),overall,createdAt:index===0?ago(48):index===1?ago(17):ago(3)};await prisma.metricSnapshot.upsert({where:{id:row.id},update:row,create:row})}}

  const reportRows=[
    {id:"report-admin-debug",roomId:"room-completed-debug",userId:admin.id,summary:"Jordan established a clear hypothesis tree, prevented premature convergence, and translated technical uncertainty into a concise decision log.",strengths:["Structured decomposition","Decision documentation","Calm facilitation"],weaknesses:["Could delegate investigation earlier"],mistakes:["Initially underweighted a cache invalidation path"],suggestions:["Assign explicit owners to hypotheses within the first five minutes"],improvementPlan:["Run two timed incident rooms","Practice confidence calibration"],confidence:.91,provider:"evidence-engine"},
    {id:"report-admin-strategy",roomId:"room-completed-strategy",userId:admin.id,summary:"Jordan connected market, regulatory, and operational constraints into a coherent launch sequence while keeping the group aligned on reversible decisions.",strengths:["Systems thinking","Stakeholder communication","Prioritization"],weaknesses:["Financial sensitivity analysis was light"],mistakes:["One adoption assumption went unchallenged"],suggestions:["Quantify the two most fragile assumptions before recommendation"],improvementPlan:["Use a pre-mortem template","Add expected-value ranges"],confidence:.88,provider:"evidence-engine"},
    {id:"report-admin-ai",roomId:"room-completed-ai",userId:admin.id,summary:"Jordan showed strong evaluation judgment and repeatedly separated model quality from reviewer agreement and dataset coverage.",strengths:["Evaluation reasoning","Question quality","Synthesis"],weaknesses:["Less direct contribution to implementation details"],mistakes:[],suggestions:["Pair strategic evaluation framing with a minimal executable protocol"],improvementPlan:["Build one evaluation harness","Review inter-rater reliability methods"],confidence:.9,provider:"evidence-engine"},
    {id:"report-maya-debug",roomId:"room-completed-debug",userId:"demo-maya",summary:"Maya rapidly isolated the failure boundary and improved the team’s debugging discipline by asking for falsifiable predictions.",strengths:["Hypothesis quality","Adaptability","Technical clarity"],weaknesses:["Occasionally moved faster than the shared context"],mistakes:[],suggestions:["Pause after major reframes to confirm shared understanding"],improvementPlan:["Lead a mixed-seniority debugging room"],confidence:.95,provider:"evidence-engine"},
    {id:"report-idris-debug",roomId:"room-completed-debug",userId:"demo-idris",summary:"Idris demonstrated expert infrastructure reasoning, strong ownership, and precise tradeoff communication under time pressure.",strengths:["Systems reasoning","Debugging","Leadership"],weaknesses:["Could invite alternative hypotheses earlier"],mistakes:[],suggestions:["Use one explicit dissent checkpoint"],improvementPlan:["Facilitate a blind architecture review"],confidence:.96,provider:"evidence-engine"},
    {id:"report-sofia-strategy",roomId:"room-completed-strategy",userId:"demo-sofia",summary:"Sofia reframed a market-entry debate around user trust and operational learning, materially improving the final rollout sequence.",strengths:["Reframing","Visual reasoning","Facilitation"],weaknesses:["Revenue modeling was secondary"],mistakes:[],suggestions:["Pair qualitative reframes with a quantified decision threshold"],improvementPlan:["Practice product-finance tradeoff rooms"],confidence:.92,provider:"evidence-engine"},
    {id:"report-aisha-ai",roomId:"room-completed-ai",userId:"demo-aisha",summary:"Aisha led a rigorous evaluation design, exposed sampling bias, and built consensus without flattening legitimate uncertainty.",strengths:["Research design","Leadership","Communication"],weaknesses:["Could simplify the final explanation for non-research audiences"],mistakes:[],suggestions:["End with a three-sentence executive interpretation"],improvementPlan:["Present one evaluation design to product leaders"],confidence:.96,provider:"evidence-engine"},
  ];
  for(const r of reportRows) await prisma.performanceReport.upsert({where:{id:r.id},update:{...r,status:ReportStatus.COMPLETED,completedAt:ago(2)},create:{...r,status:ReportStatus.COMPLETED,createdAt:ago(4),completedAt:ago(2)}});

  for(const roomId of ["room-completed-debug","room-completed-strategy","room-completed-ai"]){const users=participants[roomId]!;for(let i=0;i<users.length;i++){const userId=users[i]![0];for(let j=1;j<=3;j++){const event={id:`event-${roomId}-${i}-${j}`,roomId,userId,operationId:`demo-${i}-${j}`,sequence:BigInt(i*10+j),type:j===1?"CHAT":j===2?"NOTES_UPDATE":"CODE_UPDATE",payload:j===1?{text:"I’m making the assumption explicit before we commit to the next branch."}:j===2?{section:"decision-log",text:"Hypothesis, evidence, confidence, next test"}:{file:"solution.ts",linesChanged:8},createdAt:ago(4,2)};await prisma.roomEvent.upsert({where:{id:event.id},update:event,create:event})}}}

  const grants:Record<string,string[]>={"demo-maya":["first-room","top-communicator","adaptive-thinker","systems-cartographer"],"demo-idris":["first-room","calm-under-pressure","systems-cartographer","evidence-leader"],"demo-aisha":["first-room","top-communicator","evidence-leader"],"demo-sofia":["first-room","top-communicator","adaptive-thinker"],[admin.id]:["first-room","adaptive-thinker","evidence-leader"]};
  const badgeMap=new Map((await prisma.badge.findMany()).map(b=>[b.slug,b.id]));
  for(const [userId,slugs] of Object.entries(grants)) for(const slug of slugs){const badgeId=badgeMap.get(slug)!;await prisma.userBadge.upsert({where:{userId_badgeId:{userId,badgeId}},update:{},create:{userId,badgeId,earnedAt:ago(Math.floor(Math.random()*30)+3)}})}

  for(const followingId of people.filter(p=>p.role===UserRole.USER).map(p=>p.id)) await prisma.follow.upsert({where:{followerId_followingId:{followerId:admin.id,followingId}},update:{},create:{followerId:admin.id,followingId,createdAt:ago(60)}});
  const networkFollows: Array<[string,string]> = [["demo-maya","demo-idris"],["demo-idris","demo-maya"],["demo-aisha","demo-maya"],["demo-sofia","demo-aisha"],["demo-noah","demo-idris"],["demo-kenji","demo-idris"],["demo-lena","demo-aisha"],["demo-omar","demo-sofia"]];
  for(const [followerId,followingId] of networkFollows) await prisma.follow.upsert({where:{followerId_followingId:{followerId,followingId}},update:{},create:{followerId,followingId,createdAt:ago(40)}});

  const posts=[
    {id:"post-maya",authorId:"demo-maya",content:"The most useful moment in today’s agent room was not the final architecture. It was when the team noticed we were treating silent failure as a model problem instead of an observability problem. The trace made that shift visible.",createdAt:ago(0,3)},
    {id:"post-idris",authorId:"demo-idris",content:"New verified milestone: 92.8 global score after the production debug relay. My biggest growth area remains inviting dissent before the room converges. That is exactly the kind of feedback a normal interview never captures.",createdAt:ago(1)},
    {id:"post-sofia",authorId:"demo-sofia",content:"Design critique insight: uncertainty should not be a warning label added at the end. It should shape the interaction model from the first decision. We mapped three levels of user agency in today’s live room.",createdAt:ago(2)},
    {id:"post-aisha",authorId:"demo-aisha",content:"A high agreement score can still hide a bad evaluation. In our multimodal session, the key question became: agreement about what, across which subpopulation, under what reviewer instruction?",createdAt:ago(3)},
    {id:"post-kenji",authorId:"demo-kenji",content:"Pressure handling is not about appearing calm. It is about preserving hypothesis quality when the clock is loud. Looking forward to the zero-trust simulation this week.",createdAt:ago(4)},
    {id:"post-noah",authorId:"demo-noah",content:"A model recommendation without a decision threshold is just a ranked opinion. Today’s room improved when we wrote the action rule before optimizing the metric.",createdAt:ago(6)},
  ];
  for(const p of posts) await prisma.post.upsert({where:{id:p.id},update:p,create:p});
  for(const c of [
    {id:"comment-1",postId:"post-maya",authorId:"demo-aisha",content:"That reframe also changed what evidence we collected. Strong moment.",createdAt:ago(0,2)},
    {id:"comment-2",postId:"post-idris",authorId:"demo-kenji",content:"The dissent checkpoint is a good idea. I’m borrowing it for the incident room.",createdAt:ago(0,4)},
    {id:"comment-3",postId:"post-sofia",authorId:"demo-omar",content:"The three agency levels made the business tradeoff much easier to explain.",createdAt:ago(1)},
    {id:"comment-4",postId:"post-aisha",authorId:"demo-maya",content:"Especially important when agreement is being used as a proxy for truth.",createdAt:ago(2)},
  ]) await prisma.comment.upsert({where:{id:c.id},update:c,create:c});
  for(const postId of ["post-maya","post-idris","post-sofia"]) await prisma.bookmark.upsert({where:{userId_postId:{userId:admin.id,postId}},update:{},create:{userId:admin.id,postId,createdAt:ago(1)}});

  const company=await prisma.company.upsert({where:{slug:"atlas-labs"},update:{name:"Atlas Labs",tagline:"Infrastructure for teams building at global scale",description:"Global infrastructure company using live evidence to hire and develop technical teams.",website:"https://example.com",industry:"Software & Technology",headquarters:"San Francisco, United States",companySize:"201–500",foundedYear:2019},create:{id:"company-atlas",name:"Atlas Labs",slug:"atlas-labs",tagline:"Infrastructure for teams building at global scale",description:"Global infrastructure company using live evidence to hire and develop technical teams.",website:"https://example.com",industry:"Software & Technology",headquarters:"San Francisco, United States",companySize:"201–500",foundedYear:2019}});
  const companyMembers: Array<[string,string]> = [["demo-alex","OWNER"],["demo-nora","RECRUITER"],[admin.id,"ADMIN"]];
  for(const [userId,role] of companyMembers) await prisma.companyMember.upsert({where:{companyId_userId:{companyId:company.id,userId}},update:{role},create:{companyId:company.id,userId,role}});

  const jobs = [
    {
      id:"job-atlas-backend",
      companyId:company.id,
      createdById:"demo-nora",
      title:"Senior Backend Engineer",
      description:"Own high-throughput APIs and distributed services used by global engineering teams. You will design resilient systems, review architecture, debug production failures, and collaborate closely with product and infrastructure peers. We care about clear reasoning, reliable execution, and the ability to explain tradeoffs under real constraints.",
      location:"Lahore, Pakistan",
      country:"Pakistan",
      workplaceType:"HYBRID",
      employmentType:"FULL_TIME",
      seniority:"Senior",
      salaryMin:700000,
      salaryMax:1100000,
      salaryCurrency:"PKR",
      skills:["System Design","Databases","APIs","Distributed Systems","Go"],
      status:JobStatus.OPEN,
      publishedAt:ago(3),
      closesAt:ahead(24),
    },
    {
      id:"job-atlas-people",
      companyId:company.id,
      createdById:"demo-nora",
      title:"People Operations Partner",
      description:"Partner with managers and teams on hiring quality, employee experience, performance conversations, and organizational programs. This role needs structured judgment, strong communication, discretion, and the ability to turn ambiguous people problems into clear actions. Proof Sessions for this role focus on behavioral reasoning and stakeholder communication, not coding.",
      location:"Remote · Asia",
      country:null,
      workplaceType:"REMOTE",
      employmentType:"FULL_TIME",
      seniority:"Mid–Senior",
      salaryMin:null,
      salaryMax:null,
      salaryCurrency:null,
      skills:["People Operations","Interviewing","Stakeholder Management","Communication"],
      status:JobStatus.OPEN,
      publishedAt:ago(1),
      closesAt:ahead(30),
    },
    {
      id:"job-atlas-design",
      companyId:company.id,
      createdById:"demo-alex",
      title:"Product Designer · Developer Tools",
      description:"Shape complex technical workflows into products that feel clear, fast, and trustworthy. You will work with engineering and research teams, prototype interaction models, run critiques, and own end-to-end product design for developer-facing systems.",
      location:"San Francisco, United States",
      country:"United States",
      workplaceType:"HYBRID",
      employmentType:"FULL_TIME",
      seniority:"Senior",
      salaryMin:165000,
      salaryMax:215000,
      salaryCurrency:"USD",
      skills:["Product Design","Figma","Systems Thinking","Research"],
      status:JobStatus.DRAFT,
      publishedAt:null,
      closesAt:null,
    },
  ];
  for (const job of jobs) {
    await prisma.job.upsert({
      where:{id:job.id},
      update:job,
      create:job,
    });
  }

  for (const application of [
    {id:"application-backend-maya",jobId:"job-atlas-backend",userId:"demo-maya",status:ApplicationStatus.APPLIED,coverNote:"I’m interested in the reliability and systems work. My recent Proof sessions include agent recovery and distributed failure analysis.",appliedAt:ago(1)},
    {id:"application-backend-idris",jobId:"job-atlas-backend",userId:"demo-idris",status:ApplicationStatus.REVIEWING,coverNote:"This role maps closely to my distributed systems work and production reliability experience.",appliedAt:ago(2),reviewedAt:ago(1)},
    {id:"application-people-omar",jobId:"job-atlas-people",userId:"demo-omar",status:ApplicationStatus.REVIEWING,coverNote:"My work sits at the intersection of strategy, communication, and operating decisions across teams.",appliedAt:ago(1),reviewedAt:ago(0,6)},
  ]) {
    await prisma.jobApplication.upsert({
      where:{id:application.id},
      update:application,
      create:application,
    });
  }

  await prisma.savedJob.upsert({
    where:{userId_jobId:{userId:"demo-aisha",jobId:"job-atlas-backend"}},
    update:{},
    create:{userId:"demo-aisha",jobId:"job-atlas-backend"},
  });
  await prisma.assessment.upsert({where:{id:"assessment-platform"},update:{companyId:company.id,challengeId:"seed-distributed-rate-limiter",title:"Senior Platform Engineer Live Assessment",description:"A 60-minute collaborative architecture and failure-recovery assessment.",status:AssessmentStatus.ACTIVE,startsAt:ahead(3),endsAt:ahead(17)},create:{id:"assessment-platform",companyId:company.id,challengeId:"seed-distributed-rate-limiter",title:"Senior Platform Engineer Live Assessment",description:"A 60-minute collaborative architecture and failure-recovery assessment.",status:AssessmentStatus.ACTIVE,startsAt:ahead(3),endsAt:ahead(17)}});
  for(const userId of ["demo-idris","demo-maya","demo-kenji"]) await prisma.assessmentInvite.upsert({where:{assessmentId_userId:{assessmentId:"assessment-platform",userId}},update:{status:userId==="demo-idris"?"ACCEPTED":"INVITED"},create:{assessmentId:"assessment-platform",userId,status:userId==="demo-idris"?"ACCEPTED":"INVITED",invitedAt:ago(2)}});

  await prisma.verificationRequest.upsert({where:{id:"verify-omar"},update:{userId:"demo-omar",evidenceObjectKey:"verification/demo-omar/passport-redacted.pdf",status:VerificationStatus.PENDING},create:{id:"verify-omar",userId:"demo-omar",evidenceObjectKey:"verification/demo-omar/passport-redacted.pdf",status:VerificationStatus.PENDING,createdAt:ago(2)}});
  for(const [key,enabled,description] of [["ai-observer-v2",true,"Use the enhanced evidence synthesis pipeline"],["public-rankings",true,"Display public global intelligence rankings"],["company-live-watch",true,"Enable company live-session observation"],["experimental-cognitive-map",false,"Preview cognitive map visualization"]] as const) await prisma.featureFlag.upsert({where:{key},update:{enabled,description},create:{key,enabled,description}});

  for(const row of [
    {id:"cost-1",provider:"OpenAI",model:"gpt-5",inputTokens:184200,outputTokens:22100,costUsd:"8.420000",roomId:"room-completed-debug",userId:admin.id,createdAt:ago(4)},
    {id:"cost-2",provider:"Anthropic",model:"claude-sonnet",inputTokens:121400,outputTokens:18700,costUsd:"6.170000",roomId:"room-completed-strategy",userId:admin.id,createdAt:ago(11)},
    {id:"cost-3",provider:"Gemini",model:"gemini-pro",inputTokens:203500,outputTokens:26400,costUsd:"4.980000",roomId:"room-completed-ai",userId:"demo-aisha",createdAt:ago(19)},
  ]) await prisma.aiCostRecord.upsert({where:{id:row.id},update:row,create:row});
  for(const row of [
    {id:"revenue-1",companyId:company.id,type:"ASSESSMENT_CREDIT",amountUsd:"4800.00",externalRef:"inv-demo-001",createdAt:ago(28)},
    {id:"revenue-2",companyId:company.id,type:"TEAM_SUBSCRIPTION",amountUsd:"2400.00",externalRef:"sub-demo-001",createdAt:ago(2)},
  ]) await prisma.revenueEvent.upsert({where:{id:row.id},update:row,create:row});

  const conversation=await prisma.conversation.upsert({where:{id:"conversation-admin-nora"},update:{},create:{id:"conversation-admin-nora",createdAt:ago(3)}});
  for(const userId of [admin.id,"demo-nora"]) await prisma.conversationMember.upsert({where:{conversationId_userId:{conversationId:conversation.id,userId}},update:{},create:{conversationId:conversation.id,userId,joinedAt:ago(3)}});
  for(const m of [
    {id:"message-1",conversationId:conversation.id,senderId:"demo-nora",content:"The candidate comparison is much stronger with the session-level evidence. Can we show growth over the last three rooms in the investor walkthrough?",createdAt:ago(1,5)},
    {id:"message-2",conversationId:conversation.id,senderId:admin.id,content:"Yes. Open Idris or Maya from Talent Search—the metric history and completed reports are already populated.",createdAt:ago(1,4)},
    {id:"message-3",conversationId:conversation.id,senderId:"demo-nora",content:"Perfect. I’ll also use the live rate-limiter room to explain spectator mode and replayable evidence.",createdAt:ago(1,3)},
  ]) await prisma.message.upsert({where:{id:m.id},update:m,create:m});

  for(const n of [
    {id:"notice-1",userId:admin.id,type:"SESSION_REPORT",title:"New analysis complete",body:"Your Production debug relay report is ready.",link:"/rooms/room-completed-debug/report",createdAt:ago(2)},
    {id:"notice-2",userId:admin.id,type:"NETWORK",title:"Maya Chen posted an insight",body:"Silent failure became an observability problem.",link:"/feed#post-maya",createdAt:ago(0,3)},
    {id:"notice-3",userId:admin.id,type:"ASSESSMENT",title:"Assessment activity",body:"Idris Khan accepted the Senior Platform Engineer assessment.",link:"/company",createdAt:ago(1)},
  ]) await prisma.notification.upsert({where:{id:n.id},update:n,create:n});

  for(const log of [
    {id:"audit-1",actorId:admin.id,action:"DEMO_DATA_SEEDED",entityType:"Platform",entityId:"investor-demo",metadata:{users:11,rooms:8,reports:7},createdAt:ago(0)},
    {id:"audit-2",actorId:"demo-nora",action:"ASSESSMENT_CREATED",entityType:"Assessment",entityId:"assessment-platform",metadata:{company:"Atlas Labs"},createdAt:ago(3)},
  ]) await prisma.auditLog.upsert({where:{id:log.id},update:log,create:log});

  console.log(`Seeded investor demo environment for ${admin.email}`);
  console.log("Demo member password: DemoPass123!");
}
