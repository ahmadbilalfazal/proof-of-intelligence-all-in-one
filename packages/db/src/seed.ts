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

type NetworkSeedPerson = {
  id: string;
  email: string;
  name: string;
  headline: string;
  biography: string;
  country: string;
  location: string;
  industry: string;
  currentTitle: string;
  currentCompany: string | null;
  university: string;
  degree: string;
  field: string;
  isStudent: boolean;
  openToWork: boolean;
  status: "EMPLOYED" | "OPEN" | "STUDENT";
  globalScore: number;
  skills: Array<[string, number]>;
  projectName: string;
  projectDescription: string;
  credentialTitle: string;
  credentialIssuer: string;
  desiredRoles: string[];
};

const networkPeople: NetworkSeedPerson[] = [
  {id:"demo-priya",email:"priya@poi.demo",name:"Priya Nair",headline:"Digital health product leader · Care delivery",biography:"Builds healthcare products around patient safety, clinical operations, and measurable adoption. Strong cross-functional operator across product, design, engineering, and care teams.",country:"India",location:"Bengaluru, India",industry:"Healthcare",currentTitle:"Director of Product",currentCompany:"Meridian Health",university:"BITS Pilani",degree:"BE",field:"Computer Science",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:88.7,skills:[["Product Management",5],["Healthcare",5],["Strategy",4],["Stakeholder Management",5]],projectName:"Care Pathway Redesign",projectDescription:"Redesigned a chronic-care workflow spanning clinicians, patients, and operations, reducing handoff ambiguity and missed follow-ups.",credentialTitle:"Digital Health Leadership Certificate",credentialIssuer:"Health Innovation Institute",desiredRoles:["VP Product","Head of Digital Health"]},
  {id:"demo-daniel",email:"daniel@poi.demo",name:"Daniel Kim",headline:"Investment professional · Growth and technology",biography:"Evaluates growth-stage businesses with a focus on unit economics, market structure, and operating quality. Known for clear investment memos and disciplined downside analysis.",country:"South Korea",location:"Seoul, South Korea",industry:"Finance",currentTitle:"Investment Principal",currentCompany:"Northstar Capital",university:"Yonsei University",degree:"BBA",field:"Finance",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:87.9,skills:[["Financial Modeling",5],["Investment Analysis",5],["Market Research",4],["Communication",4]],projectName:"Vertical SaaS Investment Thesis",projectDescription:"Built a market map and underwriting framework for vertical SaaS opportunities across Asia.",credentialTitle:"CFA Charterholder",credentialIssuer:"CFA Institute",desiredRoles:["Investment Director","Growth Equity Principal"]},
  {id:"demo-fatima",email:"fatima@poi.demo",name:"Fatima Zahra",headline:"People leader · Organizational development",biography:"Builds people systems for scaling organizations, including manager development, workforce planning, performance, and hiring operations.",country:"Pakistan",location:"Karachi, Pakistan",industry:"Retail",currentTitle:"Head of People",currentCompany:"Solace Retail",university:"IBA Karachi",degree:"BBA",field:"Human Resource Management",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:86.3,skills:[["People Operations",5],["Organizational Design",5],["Interviewing",4],["Leadership",5]],projectName:"Manager Operating System",projectDescription:"Created a manager cadence and performance framework used across retail, logistics, and headquarters teams.",credentialTitle:"SHRM-SCP",credentialIssuer:"SHRM",desiredRoles:["Chief People Officer","VP People"]},
  {id:"demo-gabriel",email:"gabriel@poi.demo",name:"Gabriel Costa",headline:"Supply chain leader · Food and consumer operations",biography:"Runs planning, procurement, and distribution programs across multi-site operations. Brings structured tradeoff thinking to volatile supply environments.",country:"Brazil",location:"São Paulo, Brazil",industry:"Food & Consumer",currentTitle:"Director of Supply Chain",currentCompany:"Vela Foods",university:"University of São Paulo",degree:"BEng",field:"Industrial Engineering",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:84.9,skills:[["Supply Chain",5],["Procurement",5],["Operations",5],["Forecasting",4]],projectName:"Cold Chain Resilience Program",projectDescription:"Reworked supplier risk, inventory buffers, and distribution routing for a national refrigerated network.",credentialTitle:"CSCP",credentialIssuer:"ASCM",desiredRoles:["VP Supply Chain","Operations Director"]},
  {id:"demo-sara",email:"sara@poi.demo",name:"Sara Malik",headline:"Corporate counsel · Technology and commercial law",biography:"Advises technology and services companies on commercial agreements, privacy, product risk, and complex negotiations without losing sight of business outcomes.",country:"United Arab Emirates",location:"Dubai, United Arab Emirates",industry:"Legal",currentTitle:"Partner",currentCompany:"Lexora Legal",university:"University of London",degree:"LLB",field:"Law",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:85.8,skills:[["Commercial Law",5],["Negotiation",5],["Privacy",4],["Risk Analysis",5]],projectName:"AI Contracting Playbook",projectDescription:"Developed a contracting framework for AI vendors covering data rights, evaluation, liability, and deployment controls.",credentialTitle:"Solicitor of England and Wales",credentialIssuer:"Solicitors Regulation Authority",desiredRoles:["General Counsel","Legal Director"]},
  {id:"demo-ethan",email:"ethan@poi.demo",name:"Ethan Brooks",headline:"Renewable energy operator · Project delivery",biography:"Leads utility-scale renewable projects from development through commissioning, aligning engineering, finance, regulation, and field execution.",country:"United States",location:"Austin, United States",industry:"Energy",currentTitle:"VP Project Delivery",currentCompany:"Nimbus Energy",university:"Texas A&M University",degree:"BS",field:"Mechanical Engineering",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:83.6,skills:[["Project Management",5],["Renewable Energy",5],["Operations",4],["Risk Management",4]],projectName:"300MW Solar Delivery Program",projectDescription:"Coordinated development, procurement, construction, and commissioning across a multi-site solar portfolio.",credentialTitle:"PMP",credentialIssuer:"Project Management Institute",desiredRoles:["COO","VP Operations"]},
  {id:"demo-hana",email:"hana@poi.demo",name:"Hana Suzuki",headline:"UX research leader · Mobility systems",biography:"Researches complex mobility and service experiences, translating qualitative evidence into product and operations decisions.",country:"Japan",location:"Yokohama, Japan",industry:"Mobility",currentTitle:"Head of UX Research",currentCompany:"Kintsugi Mobility",university:"Keio University",degree:"MA",field:"Media Design",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:89.1,skills:[["UX Research",5],["Research",5],["Service Design",4],["Facilitation",5]],projectName:"Urban Mobility Research System",projectDescription:"Built a longitudinal research program connecting rider behavior, service operations, and product changes.",credentialTitle:"Human-Centered Design Practitioner",credentialIssuer:"HCD-Net",desiredRoles:["VP Research","Head of Customer Insight"]},
  {id:"demo-ibrahim",email:"ibrahim@poi.demo",name:"Ibrahim Saleh",headline:"Civil engineer · Urban infrastructure",biography:"Delivers complex urban infrastructure with an emphasis on construction sequencing, stakeholder coordination, safety, and schedule risk.",country:"Saudi Arabia",location:"Riyadh, Saudi Arabia",industry:"Engineering & Construction",currentTitle:"Project Director",currentCompany:"UrbanArc Engineering",university:"King Fahd University of Petroleum and Minerals",degree:"BS",field:"Civil Engineering",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:82.7,skills:[["Civil Engineering",5],["Construction",5],["Project Planning",5],["Risk Management",4]],projectName:"Transit Corridor Delivery Plan",projectDescription:"Integrated utility relocation, civil works, traffic staging, and contractor interfaces for a major urban corridor.",credentialTitle:"Professional Engineer",credentialIssuer:"Saudi Council of Engineers",desiredRoles:["Infrastructure Director","Program Director"]},
  {id:"demo-chloe",email:"chloe@poi.demo",name:"Chloe Martin",headline:"Brand strategist · Consumer growth",biography:"Connects customer insight, positioning, creative strategy, and commercial performance for consumer brands entering new markets.",country:"France",location:"Paris, France",industry:"Consumer",currentTitle:"VP Brand Strategy",currentCompany:"Aurora Consumer",university:"HEC Paris",degree:"MSc",field:"Marketing",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:86.8,skills:[["Brand Strategy",5],["Marketing",5],["Consumer Research",4],["Growth",4]],projectName:"European Market Repositioning",projectDescription:"Led a multi-market brand repositioning informed by customer research, retail data, and category economics.",credentialTitle:"Professional Diploma in Marketing",credentialIssuer:"CIM",desiredRoles:["CMO","VP Marketing"]},
  {id:"demo-mariam",email:"mariam@poi.demo",name:"Mariam Okafor",headline:"Education program leader · Learning systems",biography:"Designs and scales education programs across schools, nonprofit partners, and public systems with a focus on measurable learning outcomes.",country:"Nigeria",location:"Lagos, Nigeria",industry:"Education",currentTitle:"Executive Director",currentCompany:"GlobalEd",university:"University of Lagos",degree:"MEd",field:"Education Policy",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:85.1,skills:[["Program Management",5],["Education",5],["Partnerships",4],["Impact Measurement",5]],projectName:"Teacher Support Network",projectDescription:"Scaled a blended teacher-support program across multiple regions with shared measurement and coaching standards.",credentialTitle:"Education Leadership Fellowship",credentialIssuer:"Global Learning Foundation",desiredRoles:["Education Director","Foundation Executive"]},
  {id:"demo-lucas",email:"lucas@poi.demo",name:"Lucas Weber",headline:"Manufacturing leader · Quality and industrial systems",biography:"Improves manufacturing systems through quality engineering, process design, maintenance strategy, and frontline problem solving.",country:"Germany",location:"Stuttgart, Germany",industry:"Manufacturing",currentTitle:"Plant Director",currentCompany:"VoltWorks",university:"RWTH Aachen University",degree:"MSc",field:"Mechanical Engineering",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:84.4,skills:[["Manufacturing",5],["Quality",5],["Lean",5],["Mechanical Engineering",4]],projectName:"Zero-Defect Assembly Program",projectDescription:"Combined process capability, operator feedback, supplier quality, and visual management to reduce recurring defects.",credentialTitle:"Lean Six Sigma Black Belt",credentialIssuer:"ASQ",desiredRoles:["VP Manufacturing","Operations Director"]},
  {id:"demo-yasmin",email:"yasmin@poi.demo",name:"Yasmin Qureshi",headline:"Media executive · Content and audience strategy",biography:"Builds editorial products, content portfolios, and audience growth systems across digital media and emerging formats.",country:"United Kingdom",location:"London, United Kingdom",industry:"Media",currentTitle:"Managing Director",currentCompany:"Crescent Media",university:"University of Leeds",degree:"BA",field:"Journalism",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:83.9,skills:[["Content Strategy",5],["Editorial",5],["Audience Growth",4],["Leadership",4]],projectName:"Audience Portfolio Redesign",projectDescription:"Restructured editorial franchises around audience jobs, retention signals, and differentiated distribution.",credentialTitle:"Digital Media Leadership Award",credentialIssuer:"Media Futures Forum",desiredRoles:["Chief Content Officer","Media Director"]},
  {id:"demo-arjun",email:"arjun@poi.demo",name:"Arjun Mehta",headline:"Enterprise sales leader · B2B software",biography:"Builds complex enterprise sales motions with strong discovery, stakeholder mapping, commercial negotiation, and forecast discipline.",country:"India",location:"Mumbai, India",industry:"Software & Technology",currentTitle:"Regional Sales Director",currentCompany:"Atlas Labs",university:"NMIMS",degree:"MBA",field:"Marketing",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:80.6,skills:[["Enterprise Sales",5],["Negotiation",5],["Forecasting",4],["Communication",5]],projectName:"Enterprise Expansion Playbook",projectDescription:"Built a repeatable multi-threaded sales motion for complex infrastructure buyers.",credentialTitle:"Strategic Selling Practitioner",credentialIssuer:"Miller Heiman Group",desiredRoles:["VP Sales","Revenue Director"]},
  {id:"demo-leila",email:"leila@poi.demo",name:"Leila Haddad",headline:"Clinical research manager · Digital health",biography:"Runs clinical research operations across protocol design, recruitment, site coordination, evidence quality, and cross-functional product research.",country:"Lebanon",location:"Beirut, Lebanon",industry:"Healthcare",currentTitle:"Clinical Research Manager",currentCompany:"Meridian Health",university:"American University of Beirut",degree:"MPH",field:"Epidemiology",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:82.1,skills:[["Clinical Research",5],["Epidemiology",4],["Research Operations",5],["Data Quality",4]],projectName:"Remote Monitoring Validation Study",projectDescription:"Coordinated a multi-site study validating remote monitoring workflows and escalation criteria.",credentialTitle:"Good Clinical Practice Certification",credentialIssuer:"TransCelerate",desiredRoles:["Director Clinical Research","Research Operations Lead"]},
  {id:"demo-tomas",email:"tomas@poi.demo",name:"Tomas Novak",headline:"Operations manager · Food production",biography:"Runs daily operations, labor planning, continuous improvement, and cross-site performance for high-volume food production.",country:"Czech Republic",location:"Prague, Czech Republic",industry:"Food & Consumer",currentTitle:"Operations Manager",currentCompany:"Vela Foods",university:"Czech Technical University",degree:"MSc",field:"Industrial Engineering",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:78.9,skills:[["Operations",5],["Lean",4],["Planning",5],["Continuous Improvement",4]],projectName:"Line Changeover Improvement",projectDescription:"Reduced changeover variation through work design, visual standards, and operator-led root-cause reviews.",credentialTitle:"Lean Practitioner",credentialIssuer:"Lean Enterprise Institute",desiredRoles:["Operations Director","Plant Manager"]},
  {id:"demo-amara",email:"amara@poi.demo",name:"Amara Johnson",headline:"Customer experience leader · Retail services",biography:"Builds customer support and service operations around measurable quality, coaching, escalation design, and frontline insight.",country:"United States",location:"Atlanta, United States",industry:"Retail",currentTitle:"Director of Customer Experience",currentCompany:"Solace Retail",university:"Howard University",degree:"BA",field:"Business Administration",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:81.4,skills:[["Customer Experience",5],["Service Operations",5],["Coaching",4],["Analytics",4]],projectName:"Service Recovery Redesign",projectDescription:"Redesigned escalation and service recovery rules across stores, contact center, and ecommerce.",credentialTitle:"CCXP",credentialIssuer:"Customer Experience Professionals Association",desiredRoles:["VP Customer Experience","Service Operations Director"]},
  {id:"demo-diego",email:"diego@poi.demo",name:"Diego Romero",headline:"Architect · Complex urban projects",biography:"Designs and coordinates large mixed-use and infrastructure-adjacent projects with a focus on constructability and multidisciplinary clarity.",country:"Mexico",location:"Mexico City, Mexico",industry:"Engineering & Construction",currentTitle:"Design Director",currentCompany:"UrbanArc Engineering",university:"UNAM",degree:"BArch",field:"Architecture",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:80.8,skills:[["Architecture",5],["Design Coordination",5],["BIM",4],["Facilitation",4]],projectName:"Transit District Masterplan",projectDescription:"Coordinated architecture, mobility, utilities, phasing, and stakeholder requirements across a transit-oriented district.",credentialTitle:"Registered Architect",credentialIssuer:"FCARM",desiredRoles:["Design Director","Principal Architect"]},
  {id:"demo-noor",email:"noor@poi.demo",name:"Noor Hassan",headline:"Finance manager · Planning and performance",biography:"Connects budgeting, forecasting, operational metrics, and executive decision support for growing businesses.",country:"Pakistan",location:"Lahore, Pakistan",industry:"Finance",currentTitle:"Finance Manager",currentCompany:"Northstar Capital",university:"Lahore School of Economics",degree:"BSc",field:"Economics and Finance",isStudent:false,openToWork:false,status:"EMPLOYED",globalScore:79.7,skills:[["FP&A",5],["Financial Modeling",5],["Excel",5],["Business Partnering",4]],projectName:"Portfolio Operating Dashboard",projectDescription:"Built a planning and performance model that linked company operating metrics to investment reporting.",credentialTitle:"ACCA",credentialIssuer:"ACCA",desiredRoles:["Head of FP&A","Finance Director"]},

  {id:"demo-zainab",email:"zainab@poi.demo",name:"Zainab Tariq",headline:"Operations analyst · Open to work",biography:"Operations generalist with experience in process analysis, service metrics, and cross-functional coordination. Currently looking for a role with meaningful ownership.",country:"Pakistan",location:"Lahore, Pakistan",industry:"Operations",currentTitle:"Operations Analyst",currentCompany:null,university:"University of the Punjab",degree:"BBA",field:"Operations Management",isStudent:false,openToWork:true,status:"OPEN",globalScore:76.4,skills:[["Operations",4],["Excel",5],["Process Improvement",4],["Communication",4]],projectName:"Service Capacity Model",projectDescription:"Built a staffing and demand model for a multi-channel service operation and identified peak-capacity bottlenecks.",credentialTitle:"Google Project Management Certificate",credentialIssuer:"Google",desiredRoles:["Operations Analyst","Business Operations Associate"]},
  {id:"demo-adam",email:"adam@poi.demo",name:"Adam Reed",headline:"Product manager · Open to new opportunities",biography:"Product manager with experience in B2B workflows, discovery, roadmap tradeoffs, and platform adoption. Recently completed a product transition and is exploring the next team.",country:"Canada",location:"Toronto, Canada",industry:"Software & Technology",currentTitle:"Product Manager",currentCompany:null,university:"University of Waterloo",degree:"BMath",field:"Combinatorics and Optimization",isStudent:false,openToWork:true,status:"OPEN",globalScore:82.5,skills:[["Product Management",5],["Discovery",4],["Analytics",4],["Roadmapping",5]],projectName:"Workflow Adoption Experiment",projectDescription:"Designed and tested a workflow redesign that improved activation by simplifying the first collaborative action.",credentialTitle:"Product Analytics Certification",credentialIssuer:"Reforge",desiredRoles:["Senior Product Manager","Platform Product Manager"]},
  {id:"demo-rania",email:"rania@poi.demo",name:"Rania Haddad",headline:"Data analyst · Open to work",biography:"Analyst focused on turning messy operational and commercial data into clear decisions, dashboards, and experiments.",country:"Jordan",location:"Amman, Jordan",industry:"Analytics",currentTitle:"Data Analyst",currentCompany:null,university:"University of Jordan",degree:"BSc",field:"Statistics",isStudent:false,openToWork:true,status:"OPEN",globalScore:75.8,skills:[["SQL",5],["Analytics",5],["Tableau",4],["Statistics",4]],projectName:"Retention Cohort Analysis",projectDescription:"Built a cohort model that separated acquisition mix from product retention and surfaced the highest-value intervention point.",credentialTitle:"Google Data Analytics Professional Certificate",credentialIssuer:"Google",desiredRoles:["Data Analyst","Business Intelligence Analyst"]},
  {id:"demo-victor",email:"victor@poi.demo",name:"Victor Chen",headline:"Product designer · Available for full-time roles",biography:"Product designer who works best on complex tools, information architecture, prototyping, and close collaboration with engineering.",country:"Taiwan",location:"Taipei, Taiwan",industry:"Design",currentTitle:"Product Designer",currentCompany:null,university:"National Taiwan University of Science and Technology",degree:"BDes",field:"Industrial Design",isStudent:false,openToWork:true,status:"OPEN",globalScore:79.2,skills:[["Product Design",5],["Figma",5],["Prototyping",5],["User Research",4]],projectName:"Operations Control Center",projectDescription:"Designed an operations control interface for monitoring exceptions, ownership, and recovery actions.",credentialTitle:"Interaction Design Specialization",credentialIssuer:"UC San Diego",desiredRoles:["Senior Product Designer","Product Designer"]},
  {id:"demo-samuel",email:"samuel@poi.demo",name:"Samuel Mensah",headline:"Mechanical engineer · Open to work",biography:"Mechanical engineer with experience in maintenance, reliability, root-cause analysis, and manufacturing process improvement.",country:"Ghana",location:"Accra, Ghana",industry:"Manufacturing",currentTitle:"Mechanical Engineer",currentCompany:null,university:"Kwame Nkrumah University of Science and Technology",degree:"BSc",field:"Mechanical Engineering",isStudent:false,openToWork:true,status:"OPEN",globalScore:73.6,skills:[["Mechanical Engineering",5],["Reliability",4],["CAD",4],["Root Cause Analysis",5]],projectName:"Preventive Maintenance Optimization",projectDescription:"Prioritized maintenance intervals using downtime history, failure modes, and production criticality.",credentialTitle:"Certified Maintenance & Reliability Professional",credentialIssuer:"SMRP",desiredRoles:["Reliability Engineer","Manufacturing Engineer"]},
  {id:"demo-kavya",email:"kavya@poi.demo",name:"Kavya Iyer",headline:"Talent acquisition partner · Open to work",biography:"Recruiter focused on structured hiring, candidate experience, interview calibration, and building repeatable talent pipelines.",country:"India",location:"Hyderabad, India",industry:"Human Resources",currentTitle:"Talent Acquisition Partner",currentCompany:null,university:"Osmania University",degree:"MBA",field:"Human Resources",isStudent:false,openToWork:true,status:"OPEN",globalScore:77.1,skills:[["Recruiting",5],["Interviewing",5],["Sourcing",4],["Stakeholder Management",4]],projectName:"Interview Calibration Toolkit",projectDescription:"Created a hiring toolkit with scorecards, interviewer calibration, and decision-quality reviews.",credentialTitle:"LinkedIn Certified Professional Recruiter",credentialIssuer:"LinkedIn",desiredRoles:["Senior Recruiter","Talent Partner"]},
  {id:"demo-layla",email:"layla@poi.demo",name:"Layla Mansour",headline:"Strategy consultant · Exploring operating roles",biography:"Generalist strategist with experience in market entry, operating model redesign, growth, and executive decision support.",country:"Egypt",location:"Cairo, Egypt",industry:"Consulting",currentTitle:"Strategy Consultant",currentCompany:null,university:"American University in Cairo",degree:"BA",field:"Economics",isStudent:false,openToWork:true,status:"OPEN",globalScore:84.2,skills:[["Strategy",5],["Market Research",5],["Financial Modeling",4],["Communication",5]],projectName:"Regional Expansion Strategy",projectDescription:"Built a market-entry recommendation balancing channel economics, regulatory constraints, and execution capacity.",credentialTitle:"Business Strategy Specialization",credentialIssuer:"University of Virginia",desiredRoles:["Strategy Manager","Chief of Staff","Business Operations Lead"]},

  {id:"demo-hira",email:"hira@poi.demo",name:"Hira Siddiqui",headline:"Artificial intelligence student · Seeking internships",biography:"Undergraduate AI student building foundations in machine learning, software engineering, and responsible evaluation. Looking for hands-on internship experience.",country:"Pakistan",location:"Islamabad, Pakistan",industry:"Software & Technology",currentTitle:"BS Artificial Intelligence Student",currentCompany:null,university:"FAST-NUCES",degree:"BS",field:"Artificial Intelligence",isStudent:true,openToWork:true,status:"STUDENT",globalScore:68.4,skills:[["Python",4],["Machine Learning",3],["Data Structures",4],["Problem Solving",4]],projectName:"Campus Navigation Assistant",projectDescription:"Built a student navigation prototype combining search, structured campus data, and feedback-driven route improvements.",credentialTitle:"Machine Learning Foundations",credentialIssuer:"DeepLearning.AI",desiredRoles:["AI Intern","Software Engineering Intern"]},
  {id:"demo-jacob",email:"jacob@poi.demo",name:"Jacob Miller",headline:"MBA candidate · Strategy and operations",biography:"MBA candidate transitioning from operations into strategy, with interests in growth, organizational design, and technology-enabled business models.",country:"United States",location:"Chicago, United States",industry:"Business & Consulting",currentTitle:"MBA Candidate",currentCompany:null,university:"University of Chicago Booth School of Business",degree:"MBA",field:"Strategy",isStudent:true,openToWork:true,status:"STUDENT",globalScore:71.3,skills:[["Strategy",4],["Operations",4],["Financial Modeling",3],["Leadership",4]],projectName:"Marketplace Growth Case",projectDescription:"Developed a growth plan for a two-sided marketplace balancing acquisition, liquidity, and unit economics.",credentialTitle:"MBA Leadership Award",credentialIssuer:"Chicago Booth",desiredRoles:["Strategy Associate","Business Operations Manager"]},
  {id:"demo-nadia",email:"nadia@poi.demo",name:"Nadia Ali",headline:"Medical student · Clinical innovation",biography:"Medical student interested in clinical workflow design, patient safety, and technology that improves care without adding cognitive burden.",country:"Pakistan",location:"Karachi, Pakistan",industry:"Healthcare",currentTitle:"MBBS Student",currentCompany:null,university:"Aga Khan University",degree:"MBBS",field:"Medicine",isStudent:true,openToWork:false,status:"STUDENT",globalScore:0,skills:[["Clinical Reasoning",3],["Research",3],["Communication",4],["Healthcare",4]],projectName:"Medication Handoff Study",projectDescription:"Mapped common medication handoff failures and proposed a concise escalation checklist for student teams.",credentialTitle:"Basic Life Support",credentialIssuer:"American Heart Association",desiredRoles:["Clinical Research Intern"]},
  {id:"demo-hamza",email:"hamza@poi.demo",name:"Hamza Khan",headline:"Electrical engineering student · Energy systems",biography:"Electrical engineering student focused on power systems, controls, embedded systems, and renewable energy applications.",country:"Pakistan",location:"Lahore, Pakistan",industry:"Energy",currentTitle:"Electrical Engineering Student",currentCompany:null,university:"UET Lahore",degree:"BSc",field:"Electrical Engineering",isStudent:true,openToWork:true,status:"STUDENT",globalScore:66.9,skills:[["Electrical Engineering",4],["MATLAB",4],["Embedded Systems",3],["Power Systems",4]],projectName:"Solar Microgrid Controller",projectDescription:"Designed a simulation and control prototype for balancing solar generation, battery state, and variable campus demand.",credentialTitle:"MATLAB Onramp",credentialIssuer:"MathWorks",desiredRoles:["Electrical Engineering Intern","Energy Systems Intern"]},
  {id:"demo-elena",email:"elena@poi.demo",name:"Elena Petrova",headline:"Economics student · Finance and policy",biography:"Economics student interested in markets, corporate finance, policy, and quantitative analysis. Building practical investment and research experience.",country:"Bulgaria",location:"Sofia, Bulgaria",industry:"Finance",currentTitle:"Economics Student",currentCompany:null,university:"Sofia University",degree:"BSc",field:"Economics",isStudent:true,openToWork:true,status:"STUDENT",globalScore:70.5,skills:[["Economics",4],["Financial Modeling",3],["Excel",4],["Research",4]],projectName:"Inflation and Consumer Demand Study",projectDescription:"Analyzed category-level consumer demand shifts under inflation using public price and spending datasets.",credentialTitle:"Bloomberg Market Concepts",credentialIssuer:"Bloomberg",desiredRoles:["Investment Analyst Intern","Finance Intern"]},
  {id:"demo-tunde",email:"tunde@poi.demo",name:"Tunde Adeyemi",headline:"Law student · Commercial and technology law",biography:"Law student interested in technology transactions, privacy, commercial contracting, and the legal implications of AI-enabled products.",country:"Nigeria",location:"Abuja, Nigeria",industry:"Legal",currentTitle:"LLB Student",currentCompany:null,university:"University of Nigeria",degree:"LLB",field:"Law",isStudent:true,openToWork:true,status:"STUDENT",globalScore:69.8,skills:[["Legal Research",4],["Writing",4],["Commercial Law",3],["Negotiation",3]],projectName:"AI Procurement Legal Memo",projectDescription:"Wrote a structured risk memo for procuring an AI vendor, covering privacy, IP, liability, and audit rights.",credentialTitle:"Legal Research Skills Certificate",credentialIssuer:"Westlaw",desiredRoles:["Legal Intern","Commercial Law Intern"]},
  {id:"demo-mei",email:"mei@poi.demo",name:"Mei Lin",headline:"Industrial design student · Physical-digital products",biography:"Industrial design student exploring mobility, consumer hardware, service touchpoints, and prototyping across physical and digital experiences.",country:"China",location:"Shanghai, China",industry:"Design",currentTitle:"Industrial Design Student",currentCompany:null,university:"Tongji University",degree:"BDes",field:"Industrial Design",isStudent:true,openToWork:true,status:"STUDENT",globalScore:67.6,skills:[["Industrial Design",4],["Prototyping",4],["CAD",3],["User Research",3]],projectName:"Shared Mobility Dock",projectDescription:"Designed and prototyped a modular docking system for shared micro-mobility in dense urban neighborhoods.",credentialTitle:"Design Thinking Certificate",credentialIssuer:"IDEO U",desiredRoles:["Industrial Design Intern","Product Design Intern"]},
];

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

  for (const person of networkPeople) {
    const opportunityPreferences = person.openToWork
      ? {
          desiredRoles: person.desiredRoles,
          locations: [person.location, "Remote"],
          workplaceTypes: ["HYBRID", "REMOTE"],
          employmentTypes: person.isStudent ? ["INTERNSHIP", "PART_TIME"] : ["FULL_TIME", "CONTRACT"],
          noticePeriod: person.isStudent ? "Flexible around studies" : person.status === "OPEN" ? "Immediately" : "30 days",
          salaryMin: null,
          salaryCurrency: null,
        }
      : null;

    const userData = {
      name: person.name,
      email: person.email,
      role: UserRole.USER,
      headline: person.headline,
      biography: person.biography,
      location: person.location,
      country: person.country,
      industry: person.industry,
      currentTitle: person.currentTitle,
      currentCompany: person.currentCompany,
      isStudent: person.isStudent,
      openToWork: person.openToWork,
      opportunityPreferences: opportunityPreferences ?? undefined,
      onboardingIntent: person.openToWork
        ? ["BUILD_PROFILE", "NETWORK", "OPEN_TO_WORK"]
        : ["BUILD_PROFILE", "NETWORK"],
      onboardingCompletedAt: ago(100),
      university: person.university,
      globalScore: person.globalScore,
      identityVerifiedAt: person.isStudent ? null : ago(75),
      emailVerifiedAt: ago(100),
    };

    await prisma.user.upsert({
      where: { id: person.id },
      update: userData,
      create: {
        id: person.id,
        passwordHash: demoPassword,
        ...userData,
      },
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

  const skillNames=[...new Set([
    ...people.flatMap(p=>p.skills.map(s=>s[0])),
    ...networkPeople.flatMap(p=>p.skills.map(s=>s[0])),
  ])];
  for(const name of skillNames) await prisma.skill.upsert({where:{name},update:{},create:{name}});
  const skillRows=await prisma.skill.findMany({where:{name:{in:skillNames}}});
  const skillMap=new Map(skillRows.map(s=>[s.name,s.id]));
  for(const person of people){
    for(const [name,level] of person.skills){const skillId=skillMap.get(name)!;await prisma.userSkill.upsert({where:{userId_skillId:{userId:person.id,skillId}},update:{level},create:{userId:person.id,skillId,level}})}
  }
  for(const person of networkPeople){
    for(const [name,level] of person.skills){
      const skillId=skillMap.get(name)!;
      await prisma.userSkill.upsert({
        where:{userId_skillId:{userId:person.id,skillId}},
        update:{level},
        create:{userId:person.id,skillId,level},
      });
    }
  }
  for(const [name,level] of [["Product Strategy",5],["Data Storytelling",4],["System Design",4]] as const){const skill=await prisma.skill.upsert({where:{name},update:{},create:{name}});await prisma.userSkill.upsert({where:{userId_skillId:{userId:admin.id,skillId:skill.id}},update:{level},create:{userId:admin.id,skillId:skill.id,level}})}

  for (const [index, person] of networkPeople.entries()) {
    const studentStart = ago(900 + (index % 5) * 90);
    const graduateEnd = ago(650 + (index % 4) * 120);

    await prisma.education.upsert({
      where: { id: `edu-${person.id}` },
      update: {
        userId: person.id,
        institution: person.university,
        degree: person.degree,
        field: person.field,
        grade: person.isStudent ? null : index % 3 === 0 ? "Distinction" : null,
        activities: person.isStudent ? "Student society · Project team · Peer learning" : "Professional society · Applied projects",
        description: person.isStudent
          ? `Current study in ${person.field} with an emphasis on practical projects and collaborative problem solving.`
          : `Completed formal study in ${person.field} before moving into professional practice.`,
        startDate: studentStart,
        endDate: person.isStudent ? null : graduateEnd,
      },
      create: {
        id: `edu-${person.id}`,
        userId: person.id,
        institution: person.university,
        degree: person.degree,
        field: person.field,
        grade: person.isStudent ? null : index % 3 === 0 ? "Distinction" : null,
        activities: person.isStudent ? "Student society · Project team · Peer learning" : "Professional society · Applied projects",
        description: person.isStudent
          ? `Current study in ${person.field} with an emphasis on practical projects and collaborative problem solving.`
          : `Completed formal study in ${person.field} before moving into professional practice.`,
        startDate: studentStart,
        endDate: person.isStudent ? null : graduateEnd,
      },
    });

    if (!person.isStudent) {
      const employed = person.status === "EMPLOYED";
      await prisma.experience.upsert({
        where: { id: `exp-${person.id}` },
        update: {
          userId: person.id,
          company: employed ? person.currentCompany! : `Former ${person.industry} employer`,
          title: person.currentTitle,
          description: employed
            ? `Owns meaningful work in ${person.industry.toLowerCase()} with responsibility for decisions, delivery, and cross-functional collaboration.`
            : `Built practical experience in ${person.industry.toLowerCase()} before becoming available for a new opportunity.`,
          employmentType: "Full-time",
          location: person.location,
          startDate: ago(900 + (index % 7) * 70),
          endDate: employed ? null : ago(45 + (index % 4) * 15),
          current: employed,
        },
        create: {
          id: `exp-${person.id}`,
          userId: person.id,
          company: employed ? person.currentCompany! : `Former ${person.industry} employer`,
          title: person.currentTitle,
          description: employed
            ? `Owns meaningful work in ${person.industry.toLowerCase()} with responsibility for decisions, delivery, and cross-functional collaboration.`
            : `Built practical experience in ${person.industry.toLowerCase()} before becoming available for a new opportunity.`,
          employmentType: "Full-time",
          location: person.location,
          startDate: ago(900 + (index % 7) * 70),
          endDate: employed ? null : ago(45 + (index % 4) * 15),
          current: employed,
        },
      });
    }

    await prisma.project.upsert({
      where: { id: `project-${person.id}` },
      update: {
        userId: person.id,
        name: person.projectName,
        subtitle: `${person.industry} portfolio work`,
        description: person.projectDescription,
        url: `https://example.com/portfolio/${person.id.replace("demo-", "")}`,
        repoUrl: null,
        imageUrl: null,
        startDate: ago(260 + (index % 5) * 30),
        endDate: index % 4 === 0 ? ago(30) : null,
      },
      create: {
        id: `project-${person.id}`,
        userId: person.id,
        name: person.projectName,
        subtitle: `${person.industry} portfolio work`,
        description: person.projectDescription,
        url: `https://example.com/portfolio/${person.id.replace("demo-", "")}`,
        repoUrl: null,
        imageUrl: null,
        startDate: ago(260 + (index % 5) * 30),
        endDate: index % 4 === 0 ? ago(30) : null,
      },
    });

    await prisma.achievement.upsert({
      where: { id: `ach-${person.id}` },
      update: {
        userId: person.id,
        title: person.credentialTitle,
        description: `Professional credential or recognition supporting ${person.name}'s work in ${person.industry.toLowerCase()}.`,
        type: person.isStudent ? "CERTIFICATION" : index % 4 === 0 ? "AWARD" : "CERTIFICATION",
        issuer: person.credentialIssuer,
        credentialId: `POI-${1000 + index}`,
        url: `https://example.com/credentials/${person.id.replace("demo-", "")}`,
        occurredAt: ago(120 + (index % 8) * 35),
        expiresAt: null,
      },
      create: {
        id: `ach-${person.id}`,
        userId: person.id,
        title: person.credentialTitle,
        description: `Professional credential or recognition supporting ${person.name}'s work in ${person.industry.toLowerCase()}.`,
        type: person.isStudent ? "CERTIFICATION" : index % 4 === 0 ? "AWARD" : "CERTIFICATION",
        issuer: person.credentialIssuer,
        credentialId: `POI-${1000 + index}`,
        url: `https://example.com/credentials/${person.id.replace("demo-", "")}`,
        occurredAt: ago(120 + (index % 8) * 35),
        expiresAt: null,
      },
    });

    await prisma.featuredItem.upsert({
      where: { id: `featured-${person.id}` },
      update: {
        userId: person.id,
        type: "PROJECT",
        title: person.projectName,
        description: person.projectDescription,
        url: `https://example.com/portfolio/${person.id.replace("demo-", "")}`,
        referenceId: `project-${person.id}`,
        sortOrder: 0,
      },
      create: {
        id: `featured-${person.id}`,
        userId: person.id,
        type: "PROJECT",
        title: person.projectName,
        description: person.projectDescription,
        url: `https://example.com/portfolio/${person.id.replace("demo-", "")}`,
        referenceId: `project-${person.id}`,
        sortOrder: 0,
      },
    });

    if (person.globalScore > 0) {
      const snapshot = {
        id: `metric-${person.id}`,
        userId: person.id,
        roomId: null,
        ...metrics(person.globalScore),
        overall: person.globalScore,
        createdAt: ago(12 + (index % 10)),
      };
      await prisma.metricSnapshot.upsert({
        where: { id: snapshot.id },
        update: snapshot,
        create: snapshot,
      });
    }
  }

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

  for(const followingId of [
    ...people.filter(p=>p.role===UserRole.USER).map(p=>p.id),
    ...networkPeople.map(p=>p.id),
  ]) await prisma.follow.upsert({where:{followerId_followingId:{followerId:admin.id,followingId}},update:{},create:{followerId:admin.id,followingId,createdAt:ago(60)}});
  const networkFollows: Array<[string,string]> = [["demo-maya","demo-idris"],["demo-idris","demo-maya"],["demo-aisha","demo-maya"],["demo-sofia","demo-aisha"],["demo-noah","demo-idris"],["demo-kenji","demo-idris"],["demo-lena","demo-aisha"],["demo-omar","demo-sofia"]];
  for(const [followerId,followingId] of networkFollows) await prisma.follow.upsert({where:{followerId_followingId:{followerId,followingId}},update:{},create:{followerId,followingId,createdAt:ago(40)}});

  const broadNetworkIds = networkPeople.map((person) => person.id);
  for (let index = 0; index < broadNetworkIds.length; index += 1) {
    const followerId = broadNetworkIds[index]!;
    for (const offset of [1, 4, 9]) {
      const followingId = broadNetworkIds[(index + offset) % broadNetworkIds.length]!;
      if (followerId === followingId) continue;
      await prisma.follow.upsert({
        where:{followerId_followingId:{followerId,followingId}},
        update:{},
        create:{followerId,followingId,createdAt:ago(15 + ((index + offset) % 45))},
      });
    }
  }

  const posts=[
    {id:"post-maya",authorId:"demo-maya",content:"The most useful moment in today’s agent room was not the final architecture. It was when the team noticed we were treating silent failure as a model problem instead of an observability problem. The trace made that shift visible.",createdAt:ago(0,3)},
    {id:"post-idris",authorId:"demo-idris",content:"New verified milestone: 92.8 global score after the production debug relay. My biggest growth area remains inviting dissent before the room converges. That is exactly the kind of feedback a normal interview never captures.",createdAt:ago(1)},
    {id:"post-sofia",authorId:"demo-sofia",content:"Design critique insight: uncertainty should not be a warning label added at the end. It should shape the interaction model from the first decision. We mapped three levels of user agency in today’s live room.",createdAt:ago(2)},
    {id:"post-aisha",authorId:"demo-aisha",content:"A high agreement score can still hide a bad evaluation. In our multimodal session, the key question became: agreement about what, across which subpopulation, under what reviewer instruction?",createdAt:ago(3)},
    {id:"post-kenji",authorId:"demo-kenji",content:"Pressure handling is not about appearing calm. It is about preserving hypothesis quality when the clock is loud. Looking forward to the zero-trust simulation this week.",createdAt:ago(4)},
    {id:"post-noah",authorId:"demo-noah",content:"A model recommendation without a decision threshold is just a ranked opinion. Today’s room improved when we wrote the action rule before optimizing the metric.",createdAt:ago(6)},
    {id:"post-priya",authorId:"demo-priya",content:"Healthcare product work gets much better when we stop treating clinician time as an unlimited resource. Our latest workflow review removed two handoffs by changing the decision boundary, not by adding another screen.",createdAt:ago(0,5)},
    {id:"post-fatima",authorId:"demo-fatima",content:"A strong interview process is not a longer interview process. We are getting better signal by defining the decision evidence first and designing each conversation around one clear question.",createdAt:ago(1,2)},
    {id:"post-daniel",authorId:"demo-daniel",content:"The best investment memo I read this week separated market risk from execution risk instead of hiding both inside a single confidence score. Clear uncertainty is more useful than false precision.",createdAt:ago(2,4)},
    {id:"post-gabriel",authorId:"demo-gabriel",content:"Supply resilience is rarely one big contingency plan. It is a hundred small choices about buffers, substitutions, supplier visibility, and who is allowed to make a call when the plan breaks.",createdAt:ago(3,2)},
    {id:"post-sara",authorId:"demo-sara",content:"AI contracting gets easier when the legal review starts with the operating reality: what data enters, what output drives a decision, who can override it, and what evidence exists after something goes wrong.",createdAt:ago(4,1)},
    {id:"post-hana",authorId:"demo-hana",content:"Research note: riders described the same delay very differently depending on whether they understood what would happen next. Reliability is partly system performance and partly expectation design.",createdAt:ago(5,3)},
    {id:"post-zainab",authorId:"demo-zainab",content:"I’m currently open to operations roles in Lahore or remote. I’ve been rebuilding my portfolio around measurable process work rather than job-description bullets. The service capacity model is now featured on my profile.",createdAt:ago(1,6)},
    {id:"post-adam",authorId:"demo-adam",content:"Being between roles has been useful for one reason: I finally had time to turn old roadmap decisions into actual case studies. The uncomfortable part is seeing how often I used output as a proxy for adoption.",createdAt:ago(2,7)},
    {id:"post-hira",authorId:"demo-hira",content:"Student project update: our campus navigation prototype failed badly on accessibility routes in the first test. Fixing the data model before touching the interface taught me more than the successful demo did.",createdAt:ago(0,8)},
    {id:"post-nadia",authorId:"demo-nadia",content:"Medical training makes it obvious how expensive unclear handoffs are. Our student project is mapping medication transitions as decisions and responsibilities, not just as information transfer.",createdAt:ago(3,7)},
    {id:"post-lucas",authorId:"demo-lucas",content:"Quality metrics are useful only if operators trust the measurement. We reduced repeat defects after moving the review from a weekly dashboard into the actual shift handoff.",createdAt:ago(6,2)},
    {id:"post-mariam",authorId:"demo-mariam",content:"Education programs often measure what is easiest to count. We are redesigning one teacher-support program around evidence of changed classroom practice rather than attendance at training.",createdAt:ago(7,4)},
  ];
  for(const p of posts) await prisma.post.upsert({where:{id:p.id},update:p,create:p});
  for(const c of [
    {id:"comment-1",postId:"post-maya",authorId:"demo-aisha",content:"That reframe also changed what evidence we collected. Strong moment.",createdAt:ago(0,2)},
    {id:"comment-2",postId:"post-idris",authorId:"demo-kenji",content:"The dissent checkpoint is a good idea. I’m borrowing it for the incident room.",createdAt:ago(0,4)},
    {id:"comment-3",postId:"post-sofia",authorId:"demo-omar",content:"The three agency levels made the business tradeoff much easier to explain.",createdAt:ago(1)},
    {id:"comment-4",postId:"post-aisha",authorId:"demo-maya",content:"Especially important when agreement is being used as a proxy for truth.",createdAt:ago(2)},
  ]) await prisma.comment.upsert({where:{id:c.id},update:c,create:c});
  for(const postId of ["post-maya","post-idris","post-sofia"]) await prisma.bookmark.upsert({where:{userId_postId:{userId:admin.id,postId}},update:{},create:{userId:admin.id,postId,createdAt:ago(1)}});

  for(const [userId,postId] of [
    ["demo-zainab","post-fatima"],
    ["demo-hira","post-maya"],
    ["demo-adam","post-priya"],
    ["demo-elena","post-daniel"],
    ["demo-tunde","post-sara"],
    ["demo-mei","post-hana"],
  ] as const) await prisma.bookmark.upsert({
    where:{userId_postId:{userId,postId}},
    update:{},
    create:{userId,postId,createdAt:ago(1)},
  });

  const company=await prisma.company.upsert({where:{slug:"atlas-labs"},update:{name:"Atlas Labs",tagline:"Infrastructure for teams building at global scale",description:"Global infrastructure company using live evidence to hire and develop technical teams.",website:"https://example.com",industry:"Software & Technology",headquarters:"San Francisco, United States",companySize:"201–500",foundedYear:2019},create:{id:"company-atlas",name:"Atlas Labs",slug:"atlas-labs",tagline:"Infrastructure for teams building at global scale",description:"Global infrastructure company using live evidence to hire and develop technical teams.",website:"https://example.com",industry:"Software & Technology",headquarters:"San Francisco, United States",companySize:"201–500",foundedYear:2019}});
  const companyMembers: Array<[string,string]> = [["demo-alex","OWNER"],["demo-nora","RECRUITER"],[admin.id,"ADMIN"]];
  for(const [userId,role] of companyMembers) await prisma.companyMember.upsert({where:{companyId_userId:{companyId:company.id,userId}},update:{role},create:{companyId:company.id,userId,role}});

  const networkCompanies = [
    {id:"company-meridian",slug:"meridian-health",name:"Meridian Health",tagline:"Digital care that fits real clinical work",description:"Healthcare technology company building patient, clinician, and operations products for coordinated care delivery.",industry:"Healthcare",headquarters:"Bengaluru, India",companySize:"501–1000",foundedYear:2017,ownerId:"demo-priya",members:[["demo-leila","HIRING_MANAGER"]]},
    {id:"company-northstar",slug:"northstar-capital",name:"Northstar Capital",tagline:"Long-term capital for durable growth",description:"Growth investment firm partnering with technology, healthcare, and services businesses across global markets.",industry:"Finance",headquarters:"Seoul, South Korea",companySize:"51–200",foundedYear:2012,ownerId:"demo-daniel",members:[["demo-noor","MEMBER"]]},
    {id:"company-solace",slug:"solace-retail",name:"Solace Retail",tagline:"Modern retail built around service",description:"Omnichannel retail group operating consumer brands, stores, ecommerce, and service operations across multiple markets.",industry:"Retail",headquarters:"Karachi, Pakistan",companySize:"1001–5000",foundedYear:2008,ownerId:"demo-fatima",members:[["demo-amara","HIRING_MANAGER"]]},
    {id:"company-vela",slug:"vela-foods",name:"Vela Foods",tagline:"Better food operations from source to shelf",description:"Food production and distribution company focused on resilient supply chains, quality, and efficient multi-site operations.",industry:"Food & Consumer",headquarters:"São Paulo, Brazil",companySize:"1001–5000",foundedYear:2005,ownerId:"demo-gabriel",members:[["demo-tomas","MEMBER"]]},
    {id:"company-lexora",slug:"lexora-legal",name:"Lexora Legal",tagline:"Commercial counsel for technology businesses",description:"Business law firm advising companies on technology transactions, privacy, commercial agreements, product risk, and corporate matters.",industry:"Legal",headquarters:"Dubai, United Arab Emirates",companySize:"51–200",foundedYear:2014,ownerId:"demo-sara",members:[]},
    {id:"company-nimbus",slug:"nimbus-energy",name:"Nimbus Energy",tagline:"Delivering the next generation of power",description:"Renewable energy developer and operator delivering utility-scale solar, storage, and grid modernization projects.",industry:"Energy",headquarters:"Austin, United States",companySize:"201–500",foundedYear:2016,ownerId:"demo-ethan",members:[]},
    {id:"company-kintsugi",slug:"kintsugi-mobility",name:"Kintsugi Mobility",tagline:"Human-centered mobility for dense cities",description:"Mobility company designing shared transportation services, rider products, and fleet operations for urban markets.",industry:"Mobility",headquarters:"Yokohama, Japan",companySize:"201–500",foundedYear:2018,ownerId:"demo-hana",members:[]},
    {id:"company-urbanarc",slug:"urbanarc-engineering",name:"UrbanArc Engineering",tagline:"Infrastructure that works with the city around it",description:"Engineering and design firm delivering transit, public realm, utilities, mixed-use, and large urban infrastructure programs.",industry:"Engineering & Construction",headquarters:"Riyadh, Saudi Arabia",companySize:"501–1000",foundedYear:2011,ownerId:"demo-ibrahim",members:[["demo-diego","MEMBER"]]},
    {id:"company-aurora",slug:"aurora-consumer",name:"Aurora Consumer",tagline:"Consumer brands built from real insight",description:"Consumer group building and scaling personal care, home, and lifestyle brands across retail and digital channels.",industry:"Consumer",headquarters:"Paris, France",companySize:"501–1000",foundedYear:2010,ownerId:"demo-chloe",members:[]},
    {id:"company-globaled",slug:"globaled",name:"GlobalEd",tagline:"Learning systems that scale with people",description:"Education organization building teacher support, learning programs, assessment, and public-private partnerships across emerging markets.",industry:"Education",headquarters:"Lagos, Nigeria",companySize:"201–500",foundedYear:2013,ownerId:"demo-mariam",members:[]},
    {id:"company-voltworks",slug:"voltworks",name:"VoltWorks",tagline:"Precision manufacturing for electrified products",description:"Advanced manufacturing company producing components and assemblies for energy, mobility, and industrial customers.",industry:"Manufacturing",headquarters:"Stuttgart, Germany",companySize:"1001–5000",foundedYear:1998,ownerId:"demo-lucas",members:[]},
    {id:"company-crescent",slug:"crescent-media",name:"Crescent Media",tagline:"Useful media for ambitious audiences",description:"Digital media company producing editorial brands, specialist newsletters, video, podcasts, and professional communities.",industry:"Media",headquarters:"London, United Kingdom",companySize:"51–200",foundedYear:2020,ownerId:"demo-yasmin",members:[]},
  ] as const;

  for (const item of networkCompanies) {
    const companyRecord = await prisma.company.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        tagline: item.tagline,
        description: item.description,
        website: `https://example.com/${item.slug}`,
        industry: item.industry,
        headquarters: item.headquarters,
        companySize: item.companySize,
        foundedYear: item.foundedYear,
        verifiedAt: ago(240),
      },
      create: {
        id: item.id,
        name: item.name,
        slug: item.slug,
        tagline: item.tagline,
        description: item.description,
        website: `https://example.com/${item.slug}`,
        industry: item.industry,
        headquarters: item.headquarters,
        companySize: item.companySize,
        foundedYear: item.foundedYear,
        verifiedAt: ago(240),
      },
    });

    await prisma.companyMember.upsert({
      where: { companyId_userId: { companyId: companyRecord.id, userId: item.ownerId } },
      update: { role: "OWNER" },
      create: { companyId: companyRecord.id, userId: item.ownerId, role: "OWNER" },
    });

    for (const [userId, role] of item.members) {
      await prisma.companyMember.upsert({
        where: { companyId_userId: { companyId: companyRecord.id, userId } },
        update: { role },
        create: { companyId: companyRecord.id, userId, role },
      });
    }
  }

  await prisma.companyMember.upsert({
    where:{companyId_userId:{companyId:company.id,userId:"demo-arjun"}},
    update:{role:"MEMBER"},
    create:{companyId:company.id,userId:"demo-arjun",role:"MEMBER"},
  });

  const networkJobs = [
    {id:"job-meridian-product",companyId:"company-meridian",createdById:"demo-priya",title:"Senior Product Manager · Clinical Workflows",description:"Lead product discovery and delivery for clinician-facing workflows. You will work across clinical operations, design, engineering, analytics, and customer teams to improve safety, adoption, and care coordination.",location:"Bengaluru, India",country:"India",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Senior",skills:["Product Management","Healthcare","Research","Stakeholder Management"]},
    {id:"job-northstar-analyst",companyId:"company-northstar",createdById:"demo-daniel",title:"Investment Analyst",description:"Research markets and companies, build financial models, support investment diligence, and communicate clear recommendations with explicit assumptions and downside cases.",location:"Seoul, South Korea",country:"South Korea",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Entry–Mid",skills:["Financial Modeling","Investment Analysis","Research","Excel"]},
    {id:"job-solace-people",companyId:"company-solace",createdById:"demo-fatima",title:"People Operations Specialist",description:"Support hiring, employee operations, manager programs, workforce data, and process improvement across a fast-moving omnichannel retail organization.",location:"Karachi, Pakistan",country:"Pakistan",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Mid",skills:["People Operations","Recruiting","Communication","Analytics"]},
    {id:"job-vela-supply",companyId:"company-vela",createdById:"demo-gabriel",title:"Supply Chain Analyst",description:"Analyze demand, inventory, supplier performance, and distribution constraints to improve service levels and operating resilience across a national food network.",location:"São Paulo, Brazil",country:"Brazil",workplaceType:"ONSITE",employmentType:"FULL_TIME",seniority:"Entry–Mid",skills:["Supply Chain","Excel","Analytics","Forecasting"]},
    {id:"job-lexora-associate",companyId:"company-lexora",createdById:"demo-sara",title:"Technology Transactions Associate",description:"Support commercial technology agreements, privacy reviews, vendor negotiations, and product-risk questions for growing technology and services clients.",location:"Dubai, United Arab Emirates",country:"United Arab Emirates",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Junior",skills:["Commercial Law","Legal Research","Writing","Negotiation"]},
    {id:"job-nimbus-ops",companyId:"company-nimbus",createdById:"demo-ethan",title:"Project Operations Manager",description:"Coordinate delivery planning, contractors, engineering dependencies, schedules, and operating risks across utility-scale renewable energy projects.",location:"Austin, United States",country:"United States",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Mid–Senior",skills:["Project Management","Operations","Risk Management","Energy"]},
    {id:"job-kintsugi-research",companyId:"company-kintsugi",createdById:"demo-hana",title:"Senior UX Researcher",description:"Plan and lead qualitative and mixed-method research across rider, fleet, and service experiences, turning evidence into clear product and operations decisions.",location:"Yokohama, Japan",country:"Japan",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Senior",skills:["UX Research","Research","Facilitation","Service Design"]},
    {id:"job-urbanarc-grad",companyId:"company-urbanarc",createdById:"demo-ibrahim",title:"Graduate Infrastructure Engineer",description:"Support planning, design coordination, field analysis, and delivery of complex urban infrastructure while learning from multidisciplinary engineering teams.",location:"Riyadh, Saudi Arabia",country:"Saudi Arabia",workplaceType:"ONSITE",employmentType:"FULL_TIME",seniority:"Graduate",skills:["Civil Engineering","Project Planning","CAD","Problem Solving"]},
    {id:"job-aurora-brand",companyId:"company-aurora",createdById:"demo-chloe",title:"Brand Strategy Manager",description:"Lead consumer insight, positioning, campaign strategy, and market performance work for a portfolio of growing consumer brands across Europe.",location:"Paris, France",country:"France",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Mid–Senior",skills:["Brand Strategy","Marketing","Consumer Research","Communication"]},
    {id:"job-globaled-program",companyId:"company-globaled",createdById:"demo-mariam",title:"Program Analyst · Education",description:"Support education programs through partner coordination, implementation analysis, reporting, and structured problem solving across schools and regional teams.",location:"Lagos, Nigeria",country:"Nigeria",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Entry–Mid",skills:["Program Management","Analytics","Education","Communication"]},
    {id:"job-voltworks-quality",companyId:"company-voltworks",createdById:"demo-lucas",title:"Manufacturing Quality Engineer",description:"Own root-cause analysis, process capability, supplier quality, and continuous improvement for high-volume industrial manufacturing lines.",location:"Stuttgart, Germany",country:"Germany",workplaceType:"ONSITE",employmentType:"FULL_TIME",seniority:"Mid",skills:["Quality","Manufacturing","Root Cause Analysis","Mechanical Engineering"]},
    {id:"job-crescent-content",companyId:"company-crescent",createdById:"demo-yasmin",title:"Content Strategy Producer",description:"Develop editorial formats, research audience needs, coordinate contributors, and improve content performance across newsletters, video, and professional media products.",location:"London, United Kingdom",country:"United Kingdom",workplaceType:"HYBRID",employmentType:"FULL_TIME",seniority:"Mid",skills:["Content Strategy","Editorial","Research","Communication"]},
  ];

  for (const [index, job] of networkJobs.entries()) {
    await prisma.job.upsert({
      where:{id:job.id},
      update:{
        ...job,
        salaryMin:null,
        salaryMax:null,
        salaryCurrency:null,
        status:JobStatus.OPEN,
        publishedAt:ago(1 + (index % 9)),
        closesAt:ahead(20 + (index % 15)),
      },
      create:{
        ...job,
        salaryMin:null,
        salaryMax:null,
        salaryCurrency:null,
        status:JobStatus.OPEN,
        publishedAt:ago(1 + (index % 9)),
        closesAt:ahead(20 + (index % 15)),
      },
    });
  }

  const networkApplications = [
    ["application-zainab-solace","job-solace-people","demo-zainab",ApplicationStatus.REVIEWING],
    ["application-zainab-vela","job-vela-supply","demo-zainab",ApplicationStatus.APPLIED],
    ["application-elena-northstar","job-northstar-analyst","demo-elena",ApplicationStatus.APPLIED],
    ["application-kavya-solace","job-solace-people","demo-kavya",ApplicationStatus.FINAL_REVIEW],
    ["application-layla-nimbus","job-nimbus-ops","demo-layla",ApplicationStatus.REVIEWING],
    ["application-victor-kintsugi","job-kintsugi-research","demo-victor",ApplicationStatus.APPLIED],
    ["application-hamza-urbanarc","job-urbanarc-grad","demo-hamza",ApplicationStatus.APPLIED],
    ["application-adam-aurora","job-aurora-brand","demo-adam",ApplicationStatus.REVIEWING],
    ["application-rania-globaled","job-globaled-program","demo-rania",ApplicationStatus.APPLIED],
    ["application-samuel-voltworks","job-voltworks-quality","demo-samuel",ApplicationStatus.REVIEWING],
    ["application-mei-crescent","job-crescent-content","demo-mei",ApplicationStatus.APPLIED],
    ["application-tunde-lexora","job-lexora-associate","demo-tunde",ApplicationStatus.APPLIED],
  ] as const;

  for (const [index, [id, jobId, userId, status]] of networkApplications.entries()) {
    await prisma.jobApplication.upsert({
      where:{id},
      update:{
        jobId,
        userId,
        status,
        coverNote:"I’m interested in this role because it matches the work I want to demonstrate through my Proof profile and practical evidence.",
        appliedAt:ago(1 + (index % 6)),
        reviewedAt:status === ApplicationStatus.APPLIED ? null : ago(index % 3),
      },
      create:{
        id,
        jobId,
        userId,
        status,
        coverNote:"I’m interested in this role because it matches the work I want to demonstrate through my Proof profile and practical evidence.",
        appliedAt:ago(1 + (index % 6)),
        reviewedAt:status === ApplicationStatus.APPLIED ? null : ago(index % 3),
      },
    });
  }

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
  for(const [userId,jobId] of [
    ["demo-zainab","job-vela-supply"],
    ["demo-elena","job-northstar-analyst"],
    ["demo-kavya","job-solace-people"],
    ["demo-victor","job-kintsugi-research"],
    ["demo-samuel","job-voltworks-quality"],
    ["demo-tunde","job-lexora-associate"],
    ["demo-hamza","job-urbanarc-grad"],
  ] as const) await prisma.savedJob.upsert({
    where:{userId_jobId:{userId,jobId}},
    update:{},
    create:{userId,jobId,createdAt:ago(2)},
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
