import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { crewSeed, crewSuit } from "../game/crew";
import { drawAstronaut } from "../game/sprites";
import { personas } from "../data/identity";
import { GITHUB_LOGIN, loadProfile, type Crew, type CrewMember, type GithubProfile, type Relation } from "../lib/githubCrew";
import "./CrewDialog.css";

/** "roster" lists everyone; anything else is the GitHub login whose ID card is open. */
export type CrewView = "roster" | { login: string };

const RELATION_LABELS: Record<Relation, string> = { mutual: "Mutual", follower: "Follower", following: "Following" };

function Sprite({ member }: { member?: CrewMember }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 20, 26);
    drawAstronaut(ctx, {
      x: 10, y: 24, facing: 1, moving: false, grounded: true, jetpacking: false, animPhase: 0,
      suit: member ? crewSuit({ seed: crewSeed(member.login) }) : "pilot",
    }, 0);
  }, [member]);
  return <canvas ref={canvas} className="crew-sprite" width={20} height={26} aria-hidden="true" />;
}

function IdCard({ login, crew }: { login: string; crew: Crew | null }) {
  const self = login === GITHUB_LOGIN;
  const member = crew?.members.find((item) => item.login === login);
  const [profile, setProfile] = useState<GithubProfile | null | "error">(null);

  useEffect(() => {
    let live = true;
    setProfile(null);
    loadProfile(login).then((data) => live && setProfile(data), () => live && setProfile("error"));
    return () => { live = false; };
  }, [login]);

  const data = profile && profile !== "error" ? profile : null;
  const name = self ? personas.christine.name : data?.name || login;
  const avatar = self ? personas.rocket.avatar : member && `${member.avatar}&s=56`;
  const bio = self ? personas.christine.tagline : data?.bio;
  const stats: [string, number | undefined][] = self
    ? [["Followers", crew?.followers ?? data?.followers], ["Following", crew?.following ?? data?.following], ["Mutuals", crew?.mutuals]]
    : [["Repos", data?.public_repos], ["Followers", data?.followers], ["Following", data?.following]];
  const facts: [string, string | null | undefined][] = [
    ["Role", self ? "System Analyst" : data?.company],
    ["Base", self ? "Philippines" : data?.location],
    ["Since", data && new Date(data.created_at).toLocaleDateString("en", { month: "short", year: "numeric" })],
  ];

  return (
    <div className="crew-badge" data-relation={self ? "captain" : member?.relation}>
      <div className="crew-lanyard" aria-hidden="true" />
      <article className="crew-card">
        <div className="crew-card-band">
          <span>Flight deck ID</span>
          <strong>{self ? "Captain" : member ? RELATION_LABELS[member.relation] : "Crew"}</strong>
        </div>
        <div className="crew-card-identity">
          {avatar ? <img src={avatar} alt="" width={96} height={96} data-pixelated={!self} referrerPolicy="no-referrer" /> : <span className="crew-card-blank" />}
          <div>
            <h2 id="crew-dialog-title">{name}</h2>
            <p>@{login}</p>
            {self && <p>a.k.a. {personas.rocket.name}</p>}
          </div>
          <Sprite member={member} />
        </div>
        {bio && <p className="crew-card-bio">{bio}</p>}
        <dl className="crew-card-facts">
          {facts.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <dl className="crew-card-stats">
          {stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? "–"}</dd></div>)}
        </dl>
        {profile === null && <p className="crew-card-note" role="status">Scanning profile…</p>}
        {profile === "error" && <p className="crew-card-note" role="status">GitHub didn’t answer, so some details are missing.</p>}
        <a href={`https://github.com/${login}`} target="_blank" rel="noopener noreferrer">
          Open GitHub profile <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </article>
    </div>
  );
}

type Props = {
  view: CrewView;
  crew: Crew | null;
  failed: boolean;
  onSelect: (view: CrewView) => void;
  onClose: () => void;
};

export default function CrewDialog({ view, crew, failed, onSelect, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`crew-dialog ${view === "roster" ? "flight-deck-dialog" : "crew-dialog-card"}`}
      aria-labelledby="crew-dialog-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
    >
      <button className="flight-deck-button crew-close" type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={20} /></button>
      {view === "roster" ? (
        <div>
          <h2 id="crew-dialog-title">Crew roster</h2>
          {crew ? (
            <p className="crew-card-note">{crew.followers} followers · {crew.following} following · {crew.mutuals} mutuals</p>
          ) : (
            <p className="crew-card-note" role="status">{failed ? "The GitHub roster is unavailable right now. Try again later." : "Loading the crew…"}</p>
          )}
          <ul className="crew-roster">
            <li><button type="button" onClick={() => onSelect({ login: GITHUB_LOGIN })}><Sprite /><span>@{GITHUB_LOGIN}</span><small>Captain</small></button></li>
            {crew?.members.map((member) => (
              <li key={member.login} data-relation={member.relation}>
                <button type="button" onClick={() => onSelect({ login: member.login })}>
                  <Sprite member={member} /><span>@{member.login}</span><small>{RELATION_LABELS[member.relation]}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : <IdCard key={view.login} login={view.login} crew={crew} />}
    </dialog>
  );
}
