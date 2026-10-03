import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Check, ChevronRight, Code2, Search, UsersRound } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

const people = [
  { initials: "MC", name: "Maya Chen", role: "Senior systems engineer", tone: "avatar-blue" },
  { initials: "AR", name: "Alex Rivera", role: "Product designer", tone: "avatar-coral" },
  { initials: "NK", name: "Nia Kapoor", role: "Engineering manager", tone: "avatar-gold" },
];

const jobs = [
  ["Senior Product Engineer", "Northstar", "Remote"],
  ["Founding Designer", "Commonplace", "New York"],
  ["Staff Data Engineer", "Atlas Labs", "London"],
];

export default function Landing() {
  return (
    <main className="social-landing min-h-screen">
      <nav className="landing-nav mx-auto flex max-w-[1320px] items-center justify-between px-5 py-5 lg:px-8">
        <Logo />
        <div className="hidden items-center gap-8 text-sm font-medium text-[var(--muted)] md:flex">
          <a href="#people">People</a>
          <a href="#work">Work</a>
          <a href="#companies">Companies</a>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <Link href="/login" className="btn btn-quiet">Sign in</Link>
          <Link href="/register" className="btn btn-dark hidden sm:inline-flex">Join now</Link>
        </div>
      </nav>

      <section className="mx-auto max-w-[1320px] px-5 pb-16 pt-14 lg:px-8 lg:pb-24 lg:pt-24">
        <div className="grid items-center gap-14 lg:grid-cols-[0.92fr_1.08fr]">
          <div>
            <div className="mb-6 text-sm font-semibold text-[var(--accent)]">The professional network for modern work</div>
            <h1 className="max-w-2xl text-6xl font-semibold leading-[0.98] tracking-[-0.07em] sm:text-7xl lg:text-[92px]">
              Meet the people behind the work.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-[var(--muted)]">
              Find your people, share what you are learning, build a career you are proud of, and discover teams that value how you think and work.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/register" className="btn btn-dark px-6 py-3">Create your profile <ArrowRight size={17} /></Link>
              <Link href="/login" className="btn btn-outline px-6 py-3">Explore the network</Link>
            </div>
            <div className="mt-10 flex items-center gap-3 text-sm text-[var(--muted)]">
              <div className="flex -space-x-2">
                {people.map((person) => <div key={person.initials} className={`avatar avatar-small ${person.tone}`}>{person.initials}</div>)}
              </div>
              <span><strong className="text-[var(--ink)]">42,000+</strong> people building in public</span>
            </div>
          </div>

          <div className="relative" id="people">
            <div className="people-collage">
              <div className="profile-preview profile-preview-main">
                <div className="profile-cover cover-blue" />
                <div className="profile-body">
                  <div className="avatar avatar-large avatar-sand">MC</div>
                  <div className="mt-4 flex items-start justify-between gap-3">
                    <div><h2 className="text-xl font-semibold">Maya Chen</h2><p className="mt-1 text-sm text-[var(--muted)]">Senior systems engineer · Seattle</p></div>
                    <span className="pill pill-green"><Check size={12} /> Open to work</span>
                  </div>
                  <p className="mt-5 text-sm leading-6 text-[var(--muted)]">I make complex systems understandable and help teams do their best work.</p>
                  <div className="mt-6 flex flex-wrap gap-2"><span className="tag">Systems design</span><span className="tag">Leadership</span><span className="tag">Mentoring</span></div>
                  <div className="mt-7 flex items-center justify-between border-t border-[var(--line)] pt-4 text-xs text-[var(--muted)]"><span>1,284 connections</span><span className="font-semibold text-[var(--accent)]">View profile <ChevronRight className="inline" size={14} /></span></div>
                </div>
              </div>
              <div className="floating-card floating-card-top"><div className="eyebrow-dot" /><span>3 new people in your network</span></div>
              <div className="floating-card floating-card-bottom"><div className="flex -space-x-2">{people.map((person) => <div key={person.initials} className={`avatar avatar-tiny ${person.tone}`}>{person.initials}</div>)}</div><span>People you may know</span></div>
            </div>
          </div>
        </div>
      </section>

      <section id="work" className="border-y border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto grid max-w-[1320px] gap-14 px-5 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:px-8 lg:py-24">
          <div>
            <div className="section-kicker">One place to move forward</div>
            <h2 className="mt-4 max-w-lg text-4xl font-semibold leading-tight tracking-[-0.06em] sm:text-5xl">Your career is more than a job title.</h2>
            <p className="mt-5 max-w-md text-base leading-7 text-[var(--muted)]">A place for the conversations, projects, decisions, and relationships that shape your work.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="social-feature"><div className="feature-icon feature-icon-blue"><UsersRound size={20} /></div><h3>Find your people</h3><p>Follow thoughtful builders, meet collaborators, and have better conversations.</p></div>
            <div className="social-feature"><div className="feature-icon feature-icon-green"><Code2 size={20} /></div><h3>Show your work</h3><p>Share projects and practice that make your point more clearly than a resume can.</p></div>
            <div className="social-feature"><div className="feature-icon feature-icon-gold"><BriefcaseBusiness size={20} /></div><h3>Find the right fit</h3><p>Discover opportunities through people, context, and shared ambition.</p></div>
          </div>
        </div>
      </section>

      <section id="companies" className="mx-auto max-w-[1320px] px-5 py-20 lg:px-8 lg:py-24">
        <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><div className="section-kicker">A better way to be discovered</div><h2 className="mt-4 text-4xl font-semibold tracking-[-0.06em] sm:text-5xl">Good work finds good people.</h2></div><Link href="/register" className="text-sm font-semibold text-[var(--accent)]">See how it works <ArrowRight className="inline" size={15} /></Link></div>
        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="opportunity-card"><div className="flex items-center justify-between"><span className="pill pill-blue">Featured opportunity</span><span className="text-sm text-[var(--muted)]">Today</span></div><h3 className="mt-7 text-3xl font-semibold tracking-[-0.05em]">Build products people remember.</h3><p className="mt-3 max-w-lg leading-7 text-[var(--muted)]">Northstar is looking for curious, generous engineers who want to shape the next generation of collaborative tools.</p><div className="mt-8 flex items-center justify-between border-t border-[var(--line)] pt-5"><div className="flex items-center gap-3"><div className="company-mark">N</div><div><div className="text-sm font-semibold">Northstar</div><div className="text-xs text-[var(--muted)]">Technology · 48 people</div></div></div><Link href="/register" className="btn btn-dark">Meet the team</Link></div></div>
          <div className="job-list"><div className="flex items-center justify-between"><h3 className="font-semibold">Opportunities people like you are exploring</h3><Search size={17} className="text-[var(--muted)]" /></div>{jobs.map(([title, company, location]) => <div className="job-row" key={title}><div className="company-mark company-mark-soft">{company[0]}</div><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{title}</div><div className="mt-1 text-xs text-[var(--muted)]">{company} · {location}</div></div><ChevronRight size={16} className="text-[var(--muted)]" /></div>)}</div>
        </div>
      </section>

      <footer className="border-t border-[var(--line)] bg-[var(--surface)]"><div className="mx-auto flex max-w-[1320px] flex-col gap-5 px-5 py-8 text-sm text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between lg:px-8"><Logo /><span>Make your next move with people who get it.</span></div></footer>
    </main>
  );
}