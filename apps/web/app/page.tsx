import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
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
    title: "Work live",
    text: "Code, explain, sketch, review, and collaborate in shared rooms built for real work.",
  },
  {
    icon: ShieldCheck,
    title: "Build a verified record",
    text: "Completed sessions become evidence you can revisit, learn from, and carry with your profile.",
  },
  {
    icon: Search,
    title: "Get discovered for how you work",
    text: "Teams can find people through demonstrated skills and performance, not only profile keywords.",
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
            <a href="#professionals">For professionals</a>
            <a href="#teams">For teams</a>
          </nav>
          <div className="marketing-actions">
            <ThemeToggle compact />
            <Link href="/login" className="btn-secondary">Sign in</Link>
            <Link href="/register" className="btn-primary">Join Proof</Link>
          </div>
        </div>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <div className="hero-kicker">A professional network built around real work</div>
          <h1>Your work should speak before your résumé does.</h1>
          <p>
            Proof gives people a place to work together, build a visible track record, and be discovered
            through evidence of how they solve problems, communicate, and improve over time.
          </p>
          <div className="hero-actions">
            <Link href="/register" className="btn-primary btn-large">Create your profile <ArrowRight size={18} /></Link>
            <Link href="/login" className="btn-secondary btn-large">Sign in</Link>
          </div>
          <div className="hero-trust">
            <span><CheckCircle2 size={16} /> Live collaboration</span>
            <span><CheckCircle2 size={16} /> Replayable evidence</span>
            <span><CheckCircle2 size={16} /> Professional profiles</span>
          </div>
        </div>

        <div className="product-preview" aria-label="Proof product preview">
          <div className="preview-topbar">
            <span className="preview-logo">P</span>
            <div className="preview-search">Search people and skills</div>
            <span className="preview-avatar">MC</span>
          </div>
          <div className="preview-layout">
            <aside className="preview-profile">
              <span className="preview-profile-avatar">MC</span>
              <h3>Maya Chen</h3>
              <p>AI systems engineer</p>
              <div className="preview-score"><strong>94.2</strong><span>Proof score</span></div>
              <div className="preview-mini-row"><span>12 sessions</span><span>Verified</span></div>
            </aside>
            <div className="preview-feed">
              <div className="preview-card">
                <div className="preview-card-head">
                  <div><strong>Agent reliability review</strong><span>Completed today</span></div>
                  <span className="status-dot">Analyzed</span>
                </div>
                <p>Maya isolated a silent-failure boundary and improved the team’s evaluation plan by asking for falsifiable predictions.</p>
                <div className="preview-metrics">
                  <span>Problem solving <b>96</b></span>
                  <span>Communication <b>91</b></span>
                  <span>Adaptability <b>94</b></span>
                </div>
              </div>
              <div className="preview-card compact">
                <div className="preview-person-row">
                  <span className="mini-avatar">IK</span>
                  <div><strong>Idris Khan</strong><span>Distributed systems · Pakistan</span></div>
                  <button>View profile</button>
                </div>
              </div>
              <div className="preview-card compact">
                <div className="preview-person-row">
                  <span className="mini-avatar">AR</span>
                  <div><strong>Aisha Rahman</strong><span>Applied AI research · Pakistan</span></div>
                  <button>View profile</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="product" className="marketing-section">
        <div className="section-heading">
          <span>How Proof works</span>
          <h2>A network where the profile gets stronger every time you do meaningful work.</h2>
        </div>
        <div className="capability-grid">
          {capabilities.map((item) => (
            <article key={item.title} className="capability-card">
              <item.icon size={24} />
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="professionals" className="split-section">
        <div>
          <span className="section-label">For professionals</span>
          <h2>Build a career identity that is more useful than a list of claims.</h2>
          <p>
            Your profile combines the things you choose to share with evidence created while you work:
            sessions, reports, skill trends, projects, and the people you collaborate with.
          </p>
          <Link href="/register" className="text-link">Build your profile <ArrowRight size={16} /></Link>
        </div>
        <div className="feature-list">
          <div><Users size={20} /><span><strong>Professional network</strong><small>Follow people, share work, and stay in touch with collaborators.</small></span></div>
          <div><Video size={20} /><span><strong>Live rooms</strong><small>Code, draw, discuss, and solve real problems together.</small></span></div>
          <div><MessageSquareText size={20} /><span><strong>Private conversations</strong><small>Continue the relationship after the work is done.</small></span></div>
        </div>
      </section>

      <section id="teams" className="team-section">
        <div className="section-heading">
          <span>For teams</span>
          <h2>Find people with evidence behind the profile.</h2>
          <p>Search demonstrated skills, compare performance histories, and run live assessments in the same environment.</p>
        </div>
        <div className="team-demo">
          <div className="team-search-row">
            <div><Search size={17} /> System design</div>
            <span>32 profiles</span>
          </div>
          {[
            ["Idris Khan", "Distributed systems engineer", "92.8"],
            ["Maya Chen", "AI systems engineer", "94.2"],
            ["Kenji Sato", "Security engineer", "88.9"],
          ].map(([name, role, score]) => (
            <div className="candidate-row" key={name}>
              <span className="mini-avatar">{name.split(" ").map((part) => part[0]).join("")}</span>
              <div><strong>{name}</strong><span>{role}</span></div>
              <div className="candidate-score"><strong>{score}</strong><span>Proof score</span></div>
            </div>
          ))}
        </div>
      </section>

      <section className="final-cta">
        <div>
          <h2>Make your work part of your reputation.</h2>
          <p>Create a profile, join a room, and start building a professional record that gets better with time.</p>
        </div>
        <Link href="/register" className="btn-primary btn-large">Join Proof <ArrowRight size={18} /></Link>
      </section>

      <footer className="marketing-footer">
        <Logo />
        <span>© 2026 Proof</span>
      </footer>
    </main>
  );
}
