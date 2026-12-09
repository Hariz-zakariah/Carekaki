// Family & Carers, modelled on HealthHub's. Works the same for every account:
// - "My caregivers": who can see MY info. I can invite someone (Add caregivers), or they can
//   ask from their own app. Either way BOTH sides must agree. I can remove anyone any time.
// - "People under my care": whose info I can see. "Add new" sends a request; I see nothing
//   until they accept (like a friend request). If they invited me, I tap Accept.
// No OTP sharing: scammers trick seniors into reading out OTPs, so approval is one tap in the app.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui.jsx";
import { Icon } from "../components/icons.jsx";
import { useAssistant } from "../components/assistant.jsx";
import StatusLight from "../components/StatusLight.jsx";
import {
  ACCOUNTS,
  NOT_ALLOWED,
  PERMISSIONS,
  acceptInvite,
  allowRequest,
  cancelInvite,
  declineInvite,
  declineRequest,
  inviteCaregiver,
  removePerson,
  requestAccess,
  resetAccess,
  useDemo,
} from "../components/demoState.js";

// What they are to you, when you ask to look after them.
const RELATIONS = ["Grandparent", "Parent", "Spouse", "Sibling", "Child", "Grandchild", "Relative", "Friend"];
// ...and what that makes you to them.
const REVERSE = { Grandparent: "Grandchild", Parent: "Child", Child: "Parent", Grandchild: "Grandparent" };
// What a caregiver is to you, when you add them.
const CAREGIVER_RELATIONS = ["Grandson", "Granddaughter", "Grandparent", "Son", "Daughter", "Parent", "Spouse", "Sibling", "Relative", "Friend", "Helper"];

const shadow = "shadow-[0_1px_3px_rgba(23,48,45,0.10)]";
const words = (acc) => (acc.her ? { they: "she", them: "her", their: "her" } : { they: "he", them: "him", their: "his" });

// Look up a Carekaki account by NRIC (synthetic demo accounts only).
function lookup(nric) {
  const q = nric.trim().toLowerCase();
  if (q.length < 4) return null;
  const key = Object.keys(ACCOUNTS).find((k) => ACCOUNTS[k].match.test(q));
  return key ? { key, ...ACCOUNTS[key] } : null;
}

function Avatar({ letter, tone = "brand", size = "h-12 w-12" }) {
  const tones = {
    brand: "bg-brand-soft text-brand",
    purple: "bg-[#f3e8f8] text-[#6b3fa0]",
    blue: "bg-[#e4ecf6] text-[#1d5c8c]",
    white: "bg-white text-brand",
  };
  return <span className={`flex ${size} flex-none items-center justify-center rounded-2xl text-lg font-extrabold ${tones[tone]}`}>{letter}</span>;
}

// Same look as PageHeader on every other page, but the back button can be a callback (form steps).
function TopBar({ title, onBack }) {
  const navigate = useNavigate();
  return (
    <header className="-mx-4 -mt-4 mb-1 flex items-center gap-2 border-b border-line bg-white px-3 py-3">
      <button onClick={onBack || (() => navigate("/services"))} aria-label="Back" className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-mist">
        <Icon name="back" />
      </button>
      <h1 className="text-lg font-extrabold">{title}</h1>
    </header>
  );
}

// A plus inside a circle, drawn so it's exactly centred.
function PlusCircle({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 7.5v9M7.5 12h9" />
    </svg>
  );
}

function SectionHead({ title, right }) {
  return (
    <div className="flex items-center justify-between pt-2">
      <h2 className="text-[17px] font-extrabold">{title}</h2>
      {right}
    </div>
  );
}

// What a caregiver can and can't do. Money and identity always stay with the owner.
function AccessLists({ who }) {
  return (
    <div className="space-y-3 text-sm">
      <div>
        <p className="mb-2 font-bold">{who} can:</p>
        <ul className="space-y-2">
          {PERMISSIONS.map((p) => (
            <li key={p} className="flex items-center gap-2.5">
              <Icon name="check" size={20} strokeWidth={2.4} className="shrink-0 text-brand" />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-2 font-bold">{who} can't (keeps you safe from scams):</p>
        <ul className="space-y-2 text-muted">
          {NOT_ALLOWED.map((p) => (
            <li key={p} className="flex items-center gap-2.5">
              <Icon name="close" size={20} strokeWidth={2.4} className="shrink-0 text-rose-700" />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---------- Main Family & Carers page ----------
function Circle({ onAdd, onInvite }) {
  const { phone, other, access, link, nickname } = useDemo();
  const navigate = useNavigate();
  const assistant = useAssistant();
  const [showCaregivers, setShowCaregivers] = useState(true);
  const [openId, setOpenId] = useState(null);
  const them = ACCOUNTS[other];
  const w = words(them);
  const underCare = link !== "none" ? [link] : [];

  const allow = (r) => {
    allowRequest(r.id);
    if (assistant.guide) assistant.finish(`Done. ${r.name} can now see your info. You can remove this at any time.`);
  };
  // Open their page: only the services they share with you.
  const viewThem = () => navigate("/caring");

  return (
    <>
      <TopBar title="Family & Carers" />

      {/* Someone asked to be my caregiver */}
      {access.requests.length > 0 && (
        <>
          <SectionHead title={`Waiting for you (${access.requests.length})`} />
          {access.requests.map((r, i) => (
            <div key={r.id} data-ai={i === 0 ? "access-request" : undefined} className={`space-y-3 rounded-2xl border-2 border-amber-300 bg-white p-4 ${shadow}`}>
              <div className="flex items-center gap-3">
                <Avatar letter={r.name[0]} tone="blue" />
                <div className="flex-1">
                  <p className="text-[17px] font-extrabold">{r.name}</p>
                  <p className="text-sm text-muted">
                    {r.relation} · asked to be your caregiver at {r.at}
                  </p>
                </div>
              </div>
              <AccessLists who="They" />
              <div className="flex gap-2.5">
                <Button data-ai={i === 0 ? "allow-request" : undefined} className="h-12 flex-1 text-base" onClick={() => allow(r)}>
                  Allow
                </Button>
                <Button variant="secondary" className="h-12 w-28 text-base" onClick={() => declineRequest(r.id)}>
                  Decline
                </Button>
              </div>
              <p className="text-xs text-muted">Don't know this person? Tap Decline. Carekaki will never ask you for an OTP.</p>
            </div>
          ))}
        </>
      )}

      {/* My caregivers */}
      <SectionHead
        title={`My caregivers (${access.people.length})`}
        right={
          <button onClick={() => setShowCaregivers(!showCaregivers)} className="flex items-center gap-1 text-sm text-muted">
            {showCaregivers ? "Hide" : "Show"}
            <Icon name="chevron" size={16} className={showCaregivers ? "-rotate-90" : "rotate-90"} />
          </button>
        }
      />
      {showCaregivers && (
        <div className="space-y-2.5">
          {access.people.map((p) => (
            <div key={p.id} className={`rounded-2xl bg-white ${shadow}`}>
              <button onClick={() => setOpenId(openId === p.id ? null : p.id)} className="flex w-full items-center gap-3 p-4 text-left">
                <Avatar letter={p.name[0]} tone="purple" />
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-[17px] font-extrabold">
                    {p.name} <StatusLight status="allowed" />
                  </span>
                  <span className="block text-sm text-muted">
                    {p.relation} · since {p.since}
                  </span>
                </span>
                <Icon name="chevron" className={openId === p.id ? "rotate-90" : ""} />
              </button>
              {openId === p.id && (
                <div className="space-y-3 border-t border-mist p-4">
                  <AccessLists who={p.name.split(" ")[0]} />
                  <Button variant="secondary" className="h-11 w-full text-rose-700" onClick={() => removePerson(p.id)}>
                    Remove caregiver
                  </Button>
                </div>
              )}
            </div>
          ))}

          {access.invites.map((inv) => (
            <div key={inv.id} className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-amber-300 bg-white p-4">
              <Avatar letter={inv.name[0]} tone="blue" />
              <div className="flex-1">
                <p className="flex items-center gap-2 text-[17px] font-extrabold">
                  {inv.name} <StatusLight status="invited" />
                </p>
                <p className="text-sm text-muted">
                  {inv.relation} · invited {inv.at}, waiting to accept
                </p>
              </div>
              <button onClick={cancelInvite} className="text-sm font-bold text-rose-700">
                Cancel
              </button>
            </div>
          ))}

          {/* Like HealthHub's "Add caregivers" */}
          <button onClick={onInvite} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-4 text-left">
            <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-[#fbe9f3] text-[#b0407c]">
              <Icon name="family" />
            </span>
            <span className="flex-1">
              <span className="block text-[17px] font-extrabold">Add caregivers</span>
              <span className="block text-sm leading-snug text-muted">Let someone you trust help with your health info.</span>
            </span>
            <Icon name="chevron" />
          </button>
          <p className="flex items-start gap-1.5 px-1 text-xs text-muted">
            <Icon name="shield" size={14} className="mt-0.5 shrink-0" />
            Both sides must agree. Nobody can add themselves as your caregiver.
          </p>
        </div>
      )}

      {/* People under my care */}
      <div className="-mx-4 mt-2 space-y-3 bg-[#eef1f0] px-4 py-4">
        <SectionHead
          title={`Family & friends (${link === "allowed" ? 1 : 0})`}
          right={
            <button onClick={onAdd} className="flex items-center gap-1.5 text-sm font-bold text-[#1d6fa8]">
              <PlusCircle />
              Add new
            </button>
          }
        />
        <p className="-mt-2 text-sm text-muted">People under my care</p>

        {underCare.length === 0 && (
          <button onClick={onAdd} className={`flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-left ${shadow}`}>
            <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <PlusCircle size={26} />
            </span>
            <span className="flex-1">
              <span className="block text-[17px] font-extrabold">Add loved ones</span>
              <span className="block text-sm text-muted">Ask to see a loved one's health info. They need to accept first.</span>
            </span>
            <Icon name="chevron" />
          </button>
        )}

        {underCare.map((status) => (
          <div key="them" className={`rounded-2xl bg-white p-4 ${shadow}`}>
            <div
              className={`flex items-center gap-3 ${status === "allowed" ? "cursor-pointer" : ""}`}
              onClick={status === "allowed" ? viewThem : undefined}
            >
              <Avatar letter={nickname[0]} size="h-14 w-14" />
              <div className="flex-1">
                <p className="flex items-center gap-2 text-[19px] font-extrabold">
                  {nickname} <StatusLight status={status} />
                </p>
                <p className="text-sm text-muted">{them.name}</p>
                {status === "allowed" && <p className="text-sm font-bold text-brand">You're {w.their} caregiver</p>}
                {status === "pending" && <p className="text-sm font-bold text-amber-700">Request sent · waiting for {w.them}</p>}
                {status === "invited" && <p className="text-sm font-bold text-amber-700">New invite from {w.them}</p>}
                {status === "rejected" && <p className="text-sm font-bold text-rose-700">{w.they[0].toUpperCase() + w.they.slice(1)} declined</p>}
              </div>
              {status === "allowed" && <Icon name="chevron" />}
            </div>
            <div className="mt-3">
              {status === "allowed" ? (
                <Button className="h-12 w-full text-base" onClick={viewThem}>
                  Open {w.their} health services
                </Button>
              ) : status === "invited" ? (
                <div className="space-y-3">
                  <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                    {them.name} invited you to be {w.their} caregiver.
                  </p>
                  <AccessLists who="You" />
                  <div className="flex gap-2.5">
                    <Button className="h-12 flex-1 text-base" onClick={acceptInvite}>
                      Accept
                    </Button>
                    <Button variant="secondary" className="h-12 w-28 text-base" onClick={declineInvite}>
                      Decline
                    </Button>
                  </div>
                </div>
              ) : status === "rejected" ? (
                <Button variant="secondary" className="h-12 w-full text-base" onClick={() => requestAccess({})}>
                  Ask again
                </Button>
              ) : (
                <p className="rounded-xl bg-mist p-3 text-sm text-muted">You can't see anything until {w.they} taps Allow in {w.their} own app.</p>
              )}
            </div>
          </div>
        ))}
      </div>

      <button onClick={resetAccess} className="text-xs font-semibold text-muted underline">
        Reset demo access
      </button>
    </>
  );
}

// ---------- Forms ----------
function Field({ label, required, hint, children }) {
  return (
    <div>
      <div className={`rounded-2xl bg-white px-4 py-2.5 ${shadow}`}>
        <span className="block text-sm text-muted">
          {required && <span className="text-rose-600">*</span>}
          {label}
        </span>
        {children}
      </div>
      {hint && <p className="mt-1 px-2 text-xs text-muted">ⓘ {hint}</p>}
    </div>
  );
}

const inputCls = "w-full bg-transparent py-0.5 text-lg font-semibold outline-none placeholder:font-normal placeholder:text-muted/60";

function NricLookup({ label, nric, setNric, found, placeholder }) {
  return (
    <>
      <Field label={label} required hint="Required">
        <input value={nric} onChange={(e) => setNric(e.target.value.toUpperCase())} placeholder={placeholder} className={inputCls} autoComplete="off" />
      </Field>
      <div className="rounded-2xl border border-line bg-mist px-4 py-2.5">
        <span className="block text-sm text-muted">{label.replace("NRIC", "name")}</span>
        <span className={`block text-lg font-semibold ${found ? "" : "text-muted/60"}`}>{found ? found.name : "Filled in from their NRIC"}</span>
      </div>
    </>
  );
}

// I ask to look after someone. They must tap Allow.
function AddForm({ onBack, onSent }) {
  const { phone, link } = useDemo();
  const [nric, setNric] = useState("");
  const [nickname, setNickname] = useState("");
  const [relation, setRelation] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const found = lookup(nric);

  const submit = (e) => {
    e.preventDefault();
    if (!found) return setError("No Carekaki account matches this NRIC. Check it with your loved one.");
    if (found.key === phone) return setError("That's your own NRIC. Enter your loved one's NRIC instead.");
    const w = words(found);
    if (link === "invited") return setError(`${found.name} already invited you. Accept it on the Family & Carers page.`);
    if (link === "allowed") return setError(`You're already ${w.their} caregiver.`);
    if (link === "pending") return setError(`You've already sent ${w.them} a request.`);
    if (!nickname.trim() || !relation) return setError("Please fill in the required fields.");
    requestAccess({ relation: REVERSE[relation] || relation, nickname: nickname.trim() });
    onSent({
      title: "Request sent",
      text: `${found.name} will get your request in ${w.their} Carekaki app and on Telegram. You can view ${w.their} health info once ${w.they} taps Allow.`,
      status: "pending",
      statusText: `Waiting for ${w.them} to accept`,
      rows: [
        ["Family/ Friend's NRIC", mask(found.nric)],
        ["Family/ Friend's name", found.name],
        ["Display name", nickname.trim()],
        ["Relationship", relation],
        ...(email ? [["Email", email]] : []),
      ],
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" onChange={() => setError("")}>
      <TopBar title="Add Family & Friends" onBack={onBack} />
      <p className="text-[15px]">Enter your loved one's details. We'll send them a request, and they decide whether to accept.</p>
      <NricLookup label="Family/ Friend's NRIC" nric={nric} setNric={setNric} found={found} placeholder="e.g. S1234567A" />
      <Field label="Display name" required hint="What you call them, e.g. Ah Ma">
        <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="e.g. Grandma" className={inputCls} />
      </Field>
      <Field label="Relationship" required hint="What they are to you">
        <select value={relation} onChange={(e) => setRelation(e.target.value)} className={`${inputCls} appearance-none`}>
          <option value="">Choose</option>
          {RELATIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      <Field label="Email" hint="Optional. An email will also be sent to notify your loved one.">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@mail.com" className={inputCls} />
      </Field>
      <div className="flex gap-2.5 rounded-2xl bg-brand-soft p-4 text-sm">
        <Icon name="shield" size={20} className="mt-0.5 shrink-0 text-brand" />
        <p>
          <b>You'll only see their info after they accept.</b> Even then, payments, their CHAS card and their contact details stay private to them.
        </p>
      </div>
      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <Button type="submit" className="h-14 w-full text-lg">
        Send request
      </Button>
    </form>
  );
}

// I add someone as MY caregiver. They must tap Accept.
function InviteForm({ onBack, onSent }) {
  const { phone, access } = useDemo();
  const [nric, setNric] = useState("");
  const [relation, setRelation] = useState("");
  const [safe, setSafe] = useState(false);
  const [error, setError] = useState("");
  const found = lookup(nric);

  const submit = (e) => {
    e.preventDefault();
    if (!found) return setError("No Carekaki account matches this NRIC. Check it with your family member.");
    if (found.key === phone) return setError("That's your own NRIC. Enter your caregiver's NRIC instead.");
    if (access.people.some((p) => p.name === found.name)) return setError(`${found.name} is already your caregiver.`);
    if (access.invites.some((i) => i.name === found.name)) return setError(`You've already invited ${found.name}.`);
    if (access.requests.some((r) => r.name === found.name)) return setError(`${found.name} already asked to be your caregiver. Tap Allow on the Family & Carers page.`);
    if (!relation) return setError("Please choose how they're related to you.");
    if (!safe) return setError("Please confirm no one asked you to do this.");
    inviteCaregiver({ relation });
    onSent({
      title: "Invite sent",
      text: `${found.name} will get your invite in their Carekaki app. They become your caregiver once they accept. You can remove them any time.`,
      status: "invited",
      statusText: "Waiting for them to accept",
      rows: [
        ["Caregiver's NRIC", mask(found.nric)],
        ["Caregiver's name", found.name],
        ["Relationship", relation],
      ],
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" onChange={() => setError("")}>
      <TopBar title="Add Caregiver" onBack={onBack} />
      <p className="text-[15px]">Add someone you trust to help look after your health. Enter their details below.</p>
      <NricLookup label="Caregiver's NRIC" nric={nric} setNric={setNric} found={found} placeholder="e.g. T1234567A" />
      <Field label="Relationship" required hint="What they are to you">
        <select value={relation} onChange={(e) => setRelation(e.target.value)} className={`${inputCls} appearance-none`}>
          <option value="">Choose</option>
          {CAREGIVER_RELATIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      <div className={`rounded-2xl bg-white p-4 ${shadow}`}>
        <AccessLists who="They" />
      </div>
      {/* Scam check: scammers call seniors and tell them to "add" someone. */}
      <label className="flex cursor-pointer gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-sm">
        <input type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} className="mt-0.5 h-6 w-6 flex-none accent-[#2f6f68]" />
        <span>
          <b>No one asked me to do this</b> over the phone, WhatsApp or SMS. I know this person.
          <span className="mt-1 block text-xs text-amber-900">If a stranger told you to add them, stop and call the ScamShield Helpline at 1799.</span>
        </span>
      </label>
      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <Button type="submit" className="h-14 w-full text-lg">
        Send invite
      </Button>
    </form>
  );
}

const mask = (nric) => nric.replace(/^(.)\d{4}/, "$1****");

// ---------- Request / invite sent ----------
function Sent({ info, onDone }) {
  return (
    <div className="space-y-4">
      <TopBar title={info.status === "invited" ? "Add Caregiver" : "Add Family & Friends"} onBack={onDone} />
      <div className="-mx-4 space-y-3 bg-[#e6f4ef] px-6 pb-6 pt-8 text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-400 text-white">
          <Icon name="clock" size={40} strokeWidth={2.4} />
        </span>
        <h2 className="text-2xl font-extrabold">{info.title}</h2>
        <p className="text-[15px] text-muted">{info.text}</p>
      </div>
      <div className={`space-y-3 rounded-2xl bg-white p-5 ${shadow}`}>
        {info.rows.map(([k, v]) => (
          <div key={k}>
            <p className="text-sm text-muted">{k}</p>
            <p className="text-lg font-bold">{v}</p>
          </div>
        ))}
        <div>
          <p className="text-sm text-muted">Status</p>
          <p className="flex items-center gap-2 text-lg font-bold">
            <StatusLight status={info.status} /> {info.statusText}
          </p>
        </div>
      </div>
      <Button variant="secondary" className="h-14 w-full text-lg" onClick={onDone}>
        Back to Family &amp; Carers
      </Button>
    </div>
  );
}

export default function Family() {
  const [step, setStep] = useState({ name: "circle" });
  const back = () => setStep({ name: "circle" });
  const sent = (info) => setStep({ name: "sent", info });
  if (step.name === "add") return <AddForm onBack={back} onSent={sent} />;
  if (step.name === "invite") return <InviteForm onBack={back} onSent={sent} />;
  if (step.name === "sent") return <Sent info={step.info} onDone={back} />;
  return <Circle onAdd={() => setStep({ name: "add" })} onInvite={() => setStep({ name: "invite" })} />;
}
