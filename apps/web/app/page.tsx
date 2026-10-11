import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  MessageSquareText,
  Search,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

const capabilities = [
  {
    icon: Video,
    title: "Work in rooms",
    text: "Code, explain, sketch, review, and solve problems with other people in one shared workspace.",
  },
  {
    icon: ShieldCheck,
    title: "Keep the evidence",
    text: "Sessions become a durable record of the work, decisions, communication, and outcomes behind your profile.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Use it professionally",
    text: "Teams can discover people through demonstrated skills and performance history instead of profile claims alone.",
  },
];

export default function Landing() {
  return (
    <main className="marketing-page">
      <header className="marketing-nav">
        <div className="marketing-nav-inner">
          <Logo />
          <nav className="marketing-links" aria-label="Marketing navigation">
            <a href="#product">Product</a>
            <a href="#professionals">Professionals</a>
            <a href="#teams">Teams</a>
          </nav>
          <div className="marketing-actions">
            <ThemeToggle compact />
            <Link href="/login" className="btn-secondary">Sign in</Link>
            <Link href="/register" className="btn-primary">Create profile</Link>
          </div>
        </div>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <div className="hero-kicker">Professional identity, backed by work</div>
          <h1>Build a reputation people can actually inspect.</h1>
          <p>
            Proof is a professional network where live collaboration, completed work, and performance history
            become part of your profile—not just the claims you type into it.
          </p>
          <div className="hero-actions">
            <Link href="/register" className="btn-primary btn-large">
              Create your profile <ArrowRight size={17} />
            </Link>
            <Link href="/login" className="btn-secondary btn-large">Sign in</Link>
          </div>
          <div className="hero-trust">
            <span><Check size={14} /> Live collaboration</span>
            <span><Check size={14} /> Replayable work history</span>
            <span><Check size={14} /> Professional discovery</span>
          </div>
        </div>

        <div className="product-window" aria-label="Proof application preview">
          <div className="product-window-bar"><i /><i /><i /></div>
          <div className="product-window-body">
            <aside className="preview-side">
              <div className="preview-nav-line" />
              <div className="preview-nav-line short" />
              <div className="preview-nav-line" />
              <div className="preview-nav-line short" />
              <div className="preview-nav-line" />
            </aside>

            <div className="preview-center">
              <div className="preview-feed-card">
                <div className="preview-person-head">
                  <span className="avatar avatar-sm">MC</span>
                  <span><strong>Maya Chen</strong><small>AI systems engineer</small></span>
                </div>
                <p>
                  Completed a reliability review with a trace of assumptions, corrections, code changes, and the
                  final evaluation plan.
                </p>
                <div className="preview-signal-grid">
                  <div>Problem solving<b>96</b></div>
                  <div>Communication<b>91</b></div>
                  <div>Adaptability<b>94</b></div>
                </div>
              </div>
              <div className="preview-feed-card">
                <h4>Agent reliability review</h4>
                <p>
                  Live room · 4 participants · 48 minutes · report completed
                </p>
              </div>
              <div className="preview-feed-card">
                <h4>Recent work</h4>
                <p>
                  Distributed systems design, agent evaluation, debugging review, and collaborative research.
                </p>
              </div>
            </div>

            <aside className="preview-right">
              <div className="preview-person">
                <div className="preview-person-head">
                  <span className="avatar avatar-sm">IK</span>
                  <span><strong>Idris Khan</strong><small>Distributed systems</small></span>
                </div>
                <div className="preview-score">Proof score<b>92.8</b></div>
              </div>
              <div className="preview-person">
                <div className="preview-person-head">
                  <span className="avatar avatar-sm">AR</span>
                  <span><strong>Aisha Rahman</strong><small>Applied AI research</small></span>
                </div>
                <div className="preview-score">Proof score<b>90.6</b></div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section id="product" className="marketing-section">
        <div className="section-heading">
          <span>What changes</span>
          <h2>Your profile becomes a record of what you have actually done with other people.</h2>
          <p>
            Proof connects professional networking with a shared work environment. The profile is not separate
            from the work—the work is what makes the profile useful.
          </p>
        </div>
        <div className="capability-grid">
          {capabilities.map((item) => (
            <article key={item.title} className="capability-card">
              <item.icon size={22} />
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="professionals" className="marketing-split">
        <div>
          <span className="section-label">For professionals</span>
          <h2>A career profile that gets more credible as you use the product.</h2>
          <p>
            Show projects, skills, education, and experience—but also show the rooms you completed, reports you
            earned, how your performance changed, and who you worked with.
          </p>
          <Link href="/register" className="mt-5 inline-flex items-center gap-1 text-sm link-blue">
            Build your profile <ArrowRight size={14} />
          </Link>
        </div>
        <div className="feature-list">
          <div><Users size={19} /><span><strong>Professional network</strong><small>Follow people and build relationships around actual work.</small></span></div>
          <div><Video size={19} /><span><strong>Live rooms</strong><small>Work together with code, notes, whiteboards, chat, voice, video, and screen sharing.</small></span></div>
          <div><MessageSquareText size={19} /><span><strong>Conversations</strong><small>Continue working relationships privately after the room ends.</small></span></div>
        </div>
      </section>

      <section id="teams" className="marketing-split">
        <div>
          <span className="section-label">For teams</span>
          <h2>Search for evidence, not just keywords.</h2>
          <p>
            Recruiters and hiring teams can search professional profiles, compare candidates, review performance
            history, and invite people into structured live assessments.
          </p>
        </div>
        <div className="feature-list">
          <div><Search size={19} /><span><strong>Talent search</strong><small>Filter by role, skills, country, and demonstrated performance.</small></span></div>
          <div><ShieldCheck size={19} /><span><strong>Verification</strong><small>Identity and evidence can be reviewed separately from self-reported profile fields.</small></span></div>
          <div><BriefcaseBusiness size={19} /><span><strong>Assessments</strong><small>Run structured evaluation workflows without leaving the same product.</small></span></div>
        </div>
      </section>

      <footer className="marketing-footer">
        <Logo />
        <span>© 2026 Proof</span>
      </footer>
    </main>
  );
}
