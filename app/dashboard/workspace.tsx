"use client";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import Papa from "papaparse";
import {
  Navigation,
  LayoutDashboard,
  Users,
  Briefcase,
  Building,
  Files,
  Mail,
  Network,
  Clock,
  Sparkles,
  Calendar,
  ChartColumn,
  User,
  Settings,
  History,
  Plus,
} from "lucide-react";
import { client } from "../client";
import {
  schema,
  options,
  initial,
  metrics,
  stages,
  Fields,
  Row,
} from "../model";
const keys =
  "overview recruiters job_opportunities companies applications email_outreach linkedin_outreach follow_up_tasks messages interview_records analytics profiles resumes user_preferences automation_logs".split(
    " ",
  );
const names =
  "Overview|Recruiters|Job opportunities|Companies|Applications|Email outreach|LinkedIn outreach|Follow-ups|AI Message Studio|Interviews|Analytics|Profile|Resumes|Settings|Automation log".split(
    "|",
  );
const icons = [
  LayoutDashboard,
  Users,
  Briefcase,
  Building,
  Files,
  Mail,
  Network,
  Clock,
  Sparkles,
  Calendar,
  ChartColumn,
  User,
  Files,
  Settings,
  History,
];
async function api(path: string, body: object = {}) {
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw Error(j.error || "Request failed");
  return j;
}
const err = "Check your session, connection and database migration.";
export default function Workspace({
  email,
  geminiReady,
}: {
  email: string;
  geminiReady: boolean;
}) {
  const router = useRouter();
  const [provider, setProvider] = useState("Gemini");
  const [t, tab] = useState("overview"),
    [gmailError, setGmailError] = useState(false),
    [rows, set] = useState<Record<string, Row[]>>({}),
    [msg, say] = useState("Loading workspace…"),
    [busy, lock] = useState(false),
    [q, search] = useState(""),
    [filter, by] = useState(""),
    [sort, order] = useState("Recent"),
    [page, go] = useState(0),
    [item, edit] = useState<Fields>({}),
    [id, choose] = useState(""),
    [account, connect] = useState("Checking…"),
    dialog = useRef<HTMLDialogElement>(null);
  async function run(fn: () => Promise<void>) {
    lock(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(e instanceof Error ? e.message : err);
    } finally {
      lock(false);
    }
  }
  async function load() {
    const all = await Promise.all(
      Object.keys(schema).map(async (key) => {
        const list: Row[] = [];
        for (;;) {
          const { data, error } = await client()
            .from(key)
            .select("id,data,created_at")
            .order("created_at", { ascending: false })
            .order("id")
            .range(list.length, list.length + 499);
          if (error) throw Error(err);
          list.push(...data);
          if (data.length < 500) break;
        }
        return [key, list] as const;
      }),
    );
    set(Object.fromEntries(all));
  }
  useEffect(() => {
    void Promise.resolve()
      .then(load)
      .then(() => say(""))
      .catch(() => say(err));
    void api("mail/status")
      .then((j) => {
        const result = new URLSearchParams(location.search).get("gmail");
        if (result) {
          tab("user_preferences");
          setGmailError(result === "retry");
          history.replaceState(null, "", "/dashboard");
        }
        connect(j.configured ? j.email || "Disconnected" : "Setup required");
      })
      .catch(() => connect("Configuration needed"));
  }, []);
  const title = names[keys.indexOf(t)],
    fields = schema[t]?.split(",") || [],
    list = rows[t] || [],
    prefs = rows.user_preferences?.[0]?.data || initial;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: prefs.Timezone || "Asia/Kolkata",
  }).format(new Date());
  function change(key: string) {
    tab(key);
    go(0);
    search("");
    by("");
    order("Recent");
    say("");
  }
  function open(row?: Row, key = t, extra: Fields = {}) {
    if (key !== t) change(key);
    choose(row?.id || "");
    edit(
      row?.data || {
        ...Object.fromEntries(
          schema[key].split(",").map((k) => [k, options(key, k).split("|")[0]]),
        ),
        ...(key === "user_preferences" ? initial : {}),
        ...extra,
      },
    );
    dialog.current?.showModal();
  }
  async function save(remove = false, rid = id) {
    if (t === "user_preferences" && !remove)
      new Intl.DateTimeFormat("en", { timeZone: item.Timezone });
    if (t === "email_outreach")
      await api("mail/draft", { id: rid, data: item, remove });
    else {
      const table = client().from(t);
      const { error } = await (remove
        ? table.delete().eq("id", rid)
        : rid
          ? table.update({ data: item }).eq("id", rid)
          : table.insert({ data: item }));
      if (error)
        throw Error(error.code === "23505" ? "Duplicate record." : err);
    }
    dialog.current?.close();
    await load();
  }
  const shown = list
    .filter(
      (x) =>
        (!filter || x.data.Status === filter) &&
        Object.values(x.data).join(" ").toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Recent"
        ? 0
        : (a.data[sort] || "").localeCompare(b.data[sort] || ""),
    );
  const statuses = Array.from(
    new Set(list.map((x) => x.data.Status).filter(Boolean)),
  );
  const pending =
    rows.follow_up_tasks?.filter(
      (x) => x.data.Status === "Pending" && x.data.Due <= today,
    ) || [];
  const single = ["profiles", "user_preferences"].includes(t),
    report = ["overview", "analytics"].includes(t);
  return (
    <div className="shell">
      <aside>
        <nav>
          <div className="brand mb-5">
            <Navigation />
            CareerPilot AI
          </div>
          {keys.map((key, i) => {
            const Icon = icons[i];
            return (
              <button
                key={key}
                className={key === t ? "active" : ""}
                onClick={() => change(key)}
              >
                <Icon size={17} />
                {names[i]}
              </button>
            );
          })}
          <select
            aria-label="Navigate"
            value={t}
            onChange={(e) => change(e.target.value)}
          >
            {keys.map((k, i) => (
              <option value={k} key={k}>
                {names[i]}
              </option>
            ))}
          </select>
        </nav>
      </aside>
      <main>
        <header>
          <small className="break-all">{email}</small>
          <button
            className="soft"
            onClick={async () => {
              await client().auth.signOut();
              router.replace("/");
            }}
          >
            Sign out
          </button>
        </header>
        <header>
          <h1>{title}</h1>
          {t !== "automation_logs" && (
            <button
              disabled={busy || !rows.profiles}
              onClick={() =>
                report
                  ? open(undefined, "job_opportunities")
                  : open(single ? list[0] : undefined)
              }
            >
              <Plus size={17} />
              {report
                ? "Save a job"
                : single
                  ? "Edit details"
                  : t === "messages"
                    ? "Compose"
                    : "Add record"}
            </button>
          )}
        </header>
        <output aria-live="polite">{msg}</output>
        {rows.profiles && report && (
          <>
            <section className="hero !p-7">
              <small className="text-teal-200">
                {today} · {prefs.Location}
              </small>
              <h2>{pending.length} tasks due by today</h2>
              {pending.slice(0, 3).map((x) => (
                <p key={x.id}>
                  {x.data.Due} · {x.data.Task}
                </p>
              ))}
              <div className="flex flex-wrap gap-3">
                <button onClick={() => change("follow_up_tasks")}>
                  Review tasks →
                </button>
                <button
                  className="soft"
                  onClick={() => open(undefined, "messages")}
                >
                  Draft a message
                </button>
              </div>
            </section>
            <div className="gridcards">
              {Object.entries(metrics(rows)).map(([k, v]) => (
                <article key={k}>
                  <p>{k}</p>
                  <strong className="text-3xl">{v}</strong>
                </article>
              ))}
            </div>
            <p>
              Applications count records with an applied date. Response rate
              counts replied conversations per sent conversation.
            </p>
            <section>
              <h2>Application pipeline</h2>
              {stages.split("|").map((s) => {
                const n = rows.applications.filter(
                  (x) => x.data.Status === s,
                ).length;
                return (
                  <div key={s}>
                    <div className="row">
                      {s}
                      <b>{n}</b>
                    </div>
                    <progress value={n} max={rows.applications.length || 1} />
                  </div>
                );
              })}
            </section>
            <section>
              <h2>Outreach by month</h2>
              {Object.entries(
                [...rows.email_outreach, ...rows.linkedin_outreach]
                  .filter(
                    (x) =>
                      x.data.sent ||
                      ["Sent", "Replied"].includes(x.data.Status),
                  )
                  .reduce<Record<string, number>>((a, x) => {
                    const m = (
                      x.data.sent ||
                      x.data["Last contacted"] ||
                      x.created_at
                    ).slice(0, 7);
                    a[m] = (a[m] || 0) + 1;
                    return a;
                  }, {}),
              )
                .sort()
                .map(([m, n]) => (
                  <p key={m}>
                    {m} · {n} sent
                  </p>
                ))}
              <small>
                LinkedIn uses the record date if contact date is blank.
              </small>
            </section>
          </>
        )}
        {["user_preferences", "email_outreach"].includes(t) && (
          <section>
            <h2>Gmail · {account}</h2>
            <div className="row">
              {account === "Setup required" ? (
                <div>
                  <p>
                    Gmail needs a Google OAuth web client before you can
                    connect. Your drafts are still available.
                  </p>
                  <details className="mt-3">
                    <summary>Setup instructions for the site owner</summary>
                    <p>
                      Enable Gmail API in Google Cloud, configure the consent
                      screen and create a Web application client with this
                      redirect URI:
                    </p>
                    <code>
                      https://careerpilot-ai-pi-ten.vercel.app/api/mail/callback
                    </code>
                    <p>
                      Save GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET as
                      production environment variables in Vercel and redeploy.
                      Never enter a client secret in a draft.
                    </p>
                  </details>
                </div>
              ) : account === "Checking…" ? null : (
                <form action="/api/mail/connect">
                  {gmailError && (
                    <p role="alert">
                      Gmail connection was cancelled or failed. Retry and grant
                      both permissions.
                    </p>
                  )}
                  <button>Connect Gmail</button>
                </form>
              )}
              {account.includes("@") && (
                <>
                  <button
                    onClick={() =>
                      run(async () => {
                        await api("mail/sync");
                        await load();
                        say("Sync complete");
                      })
                    }
                  >
                    Check replies
                  </button>
                  <button
                    className="soft"
                    onClick={() =>
                      run(async () => {
                        await api("mail/disconnect");
                        connect("Disconnected");
                      })
                    }
                  >
                    Disconnect
                  </button>
                </>
              )}
            </div>
          </section>
        )}
        {t === "job_opportunities" && (
          <section>
            <h2>Find openings in {prefs.Location}</h2>
            {prefs.Roles.split(",").map((role) => (
              <a
                className="inline-block mr-4 text-blue-700"
                target="_blank"
                rel="noreferrer"
                key={role}
                href={
                  "https://www.linkedin.com/jobs/search/?" +
                  new URLSearchParams({
                    keywords: role.trim() + " " + prefs.Experience,
                    location: prefs.Location,
                  })
                }
              >
                {role} ↗
              </a>
            ))}
          </section>
        )}
        {t === "recruiters" && (
          <section>
            <button
              className="soft"
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([
                    Papa.unparse(
                      {
                        fields,
                        data: shown.map((x) => fields.map((k) => x.data[k])),
                      },
                      { escapeFormulae: true },
                    ),
                  ]),
                );
                a.download = "recruiters.csv";
                a.click();
                URL.revokeObjectURL(a.href);
              }}
            >
              Export CSV
            </button>
            <label>
              Import CSV with exported headers
              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    void run(async () => {
                      const p = Papa.parse<Fields>(await f.text(), {
                        header: true,
                        skipEmptyLines: true,
                      });
                      if (p.errors.length || !p.meta.fields?.includes("Name"))
                        throw Error("Check CSV headers and formatting");
                      let n = 0;
                      for (const x of p.data) {
                        if (!x.Name?.trim()) continue;
                        const { error } = await client()
                          .from(t)
                          .insert({
                            data: Object.fromEntries(
                              fields.map((k) => [k, x[k]?.trim() || ""]),
                            ),
                          });
                        if (!error) n++;
                      }
                      await load();
                      say(
                        n +
                          " imported, " +
                          (p.data.length - n) +
                          " duplicates or invalid rows skipped",
                      );
                    });
                }}
              />
            </label>
          </section>
        )}

        {!report && (
          <>
            <div className="row">
              <input
                placeholder="Search records"
                value={q}
                onChange={(e) => {
                  search(e.target.value);
                  go(0);
                }}
              />
              <select
                aria-label="Filter"
                value={filter}
                onChange={(e) => {
                  by(e.target.value);
                  go(0);
                }}
              >
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                aria-label="Sort"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                {["Recent", ...fields].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
            {!shown.length && (
              <section>
                <h2>
                  {list.length ? "No matching records" : "No records yet"}
                </h2>
                <p>
                  {t === "automation_logs"
                    ? "Scheduled checks will appear here."
                    : single
                      ? "Edit details to personalize your workspace."
                      : "Add a record or adjust your search."}
                </p>
              </section>
            )}
            {shown.slice(page * 10, page * 10 + 10).map((x) => (
              <article key={x.id}>
                <small>
                  {x.created_at.slice(0, 10)} · {x.data.Status}
                </small>
                <h2>{x.data[fields[0]]}</h2>
                {fields
                  .slice(1)
                  .filter((k) => x.data[k])
                  .map((k) => (
                    <p className="whitespace-pre-wrap" key={k}>
                      <b>{k} </b>
                      {/^https:\/\//i.test(x.data[k]) ? (
                        <a
                          className="text-blue-700"
                          href={x.data[k]}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {x.data[k]}
                        </a>
                      ) : (
                        x.data[k]
                      )}
                    </p>
                  ))}
                {x.data.reply && <p>Reply · {x.data.reply}</p>}
                <div className="flex gap-2 flex-wrap mt-4">
                  {t !== "automation_logs" && (
                    <>
                      <button disabled={busy} onClick={() => open(x)}>
                        Edit
                      </button>
                      <button
                        className="soft"
                        disabled={busy}
                        onClick={() =>
                          confirm("Delete this record?") &&
                          run(() => save(true, x.id))
                        }
                      >
                        Delete
                      </button>
                    </>
                  )}
                  {x.data.Message && (
                    <button
                      className="soft"
                      onClick={() =>
                        navigator.clipboard.writeText(x.data.Message)
                      }
                    >
                      Copy
                    </button>
                  )}
                  {t === "email_outreach" && x.data.Status === "Draft" && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        confirm(
                          "Send this exact email to " + x.data.Email + " now?",
                        ) &&
                        run(async () => {
                          await api("mail/send", {
                            id: x.id,
                            approved: true,
                            data: x.data,
                          });
                          await load();
                        })
                      }
                    >
                      Review & send
                    </button>
                  )}
                  {t === "messages" && (
                    <button
                      onClick={() =>
                        open(
                          undefined,
                          x.data.Type.startsWith("LinkedIn")
                            ? "linkedin_outreach"
                            : "email_outreach",
                          {
                            Recruiter: x.data.Recruiter,
                            Email:
                              rows.recruiters.find(
                                (r) => r.data.Name === x.data.Recruiter,
                              )?.data.Email || "",
                            Message: x.data.Message,
                            Status: "Draft",
                          },
                        )
                      }
                    >
                      Use draft
                    </button>
                  )}
                  {t === "job_opportunities" && (
                    <button
                      onClick={() =>
                        open(undefined, "applications", {
                          Job: x.data.Job,
                          Company: x.data.Company,
                          Recruiter: x.data.Recruiter,
                        })
                      }
                    >
                      Track application
                    </button>
                  )}
                </div>
              </article>
            ))}
            <div className="row">
              <button disabled={!page} onClick={() => go(page - 1)}>
                Previous
              </button>
              {shown.length} records · Page {page + 1}
              <button
                disabled={(page + 1) * 10 >= shown.length}
                onClick={() => go(page + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
        <dialog ref={dialog} aria-label={title}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => save());
            }}
          >
            <header>
              <h2>{title}</h2>
              <button
                type="button"
                className="soft"
                onClick={() => dialog.current?.close()}
              >
                Cancel
              </button>
            </header>
            {fields.map((k, i) => {
              const choices = options(t, k),
                props = {
                  value: item[k] || "",
                  required:
                    !i ||
                    !!choices ||
                    ["Timezone", "Due", "Date", "Message"].includes(k),
                  onChange: (
                    e: React.ChangeEvent<
                      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
                    >,
                  ) => edit({ ...item, [k]: e.target.value }),
                };
              return (
                <label key={k}>
                  {k}
                  {choices ? (
                    <select {...props}>
                      {Array.from(new Set([...choices.split("|"), item[k]]))
                        .filter(Boolean)
                        .map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                    </select>
                  ) : /Description|Message|Notes|Bio|Resume text|Roles/.test(
                      k,
                    ) ? (
                    <textarea {...props} />
                  ) : (
                    <input
                      {...props}
                      list={k}
                      type={
                        /date|Date|Due|Deadline|Reminder|contacted|Next follow/.test(
                          k,
                        )
                          ? "date"
                          : k === "Email"
                            ? "email"
                            : /URL|LinkedIn|Website/.test(k)
                              ? "url"
                              : "text"
                      }
                    />
                  )}
                </label>
              );
            })}
            {["Recruiter", "Company", "Job"].map((k, i) => (
              <datalist key={k} id={k}>
                {rows[["recruiters", "companies", "job_opportunities"][i]]?.map(
                  (x) => (
                    <option key={x.id} value={x.data[i ? k : "Name"]} />
                  ),
                )}
              </datalist>
            ))}
            {t === "messages" && (
              <>
                <label>
                  Writing assistant
                  <select
                    disabled={busy}
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                  >
                    <option>Gemini</option>
                    <option>OpenAI</option>
                  </select>
                </label>
                <p>
                  {provider === "Gemini"
                    ? "Gemini receives only the message type, style and job title. Keep the title free of personal details. Names and company are added locally. Other fields are excluded."
                    : "OpenAI receives all fields, your profile and latest resume text. API charges may apply."}
                </p>
                <button
                  type="button"
                  disabled={busy || (provider === "Gemini" && !geminiReady)}
                  onClick={() =>
                    run(async () => {
                      const j = await api(
                        "write",
                        provider === "Gemini"
                          ? {
                              provider,
                              item: {
                                Type: item.Type,
                                Style: item.Style,
                                Job: item.Job,
                              },
                            }
                          : {
                              provider,
                              item,
                              profile: rows.profiles[0]?.data,
                              resume: rows.resumes[0]?.data["Resume text"],
                            },
                      );
                      const names: Fields = {
                        Recruiter: item.Recruiter || "there",
                        Company: item.Company || "your company",
                        Name: rows.profiles[0]?.data.Name || "[Your name]",
                      };
                      edit({
                        ...item,
                        Message:
                          provider === "Gemini"
                            ? j.text.replace(
                                /\[(Recruiter|Company|Name)\]/g,
                                (_: string, k: string) => names[k],
                              )
                            : j.text,
                      });
                    })
                  }
                >
                  {provider === "Gemini" && !geminiReady
                    ? "Gemini setup pending"
                    : item.Message
                      ? "Regenerate"
                      : "Generate"}
                </button>
              </>
            )}
            <output>{msg}</output>
            <button disabled={busy}>{busy ? "Working…" : "Save record"}</button>
          </form>
        </dialog>
      </main>
    </div>
  );
}
