export const stages =
  "Saved|Researching|Applied|Recruiter contacted|Screening|Interview|Assessment|Offer|Rejected|Withdrawn";
export const types =
  "Introduction email|Application email|LinkedIn invitation|LinkedIn follow-up|Interview follow-up|Thank you|Recruiter response";
export const schema: Record<string, string> = {
  profiles: "Name,Skills,Experience,Bio",
  user_preferences: "Roles,Location,Experience,Timezone",
  companies: "Company,Website,Notes",
  recruiters:
    "Name,Company,Position,Email,LinkedIn,Location,Job,Source,Status,Last contacted,Next follow-up,Notes",
  job_opportunities:
    "Job,Company,Description,URL,Location,Salary,Deadline,Status,Priority,Recruiter,Notes",
  applications: "Job,Company,Recruiter,Status,Applied date,Reminder,Notes",
  email_outreach: "Email,Recruiter,Subject,Message,Status,Next follow-up",
  linkedin_outreach:
    "Recruiter,LinkedIn,Type,Message,Status,Last contacted,Next follow-up",
  follow_up_tasks: "Task,Due,Status,Notes",
  messages: "Type,Style,Recruiter,Company,Job,Description,Message",
  interview_records: "Job,Company,Date,Status,Notes",
  resumes: "Title,Resume text,URL",
  automation_logs: "Event,Date",
};
export const initial = {
  Roles:
    "Data Analyst, Business Analyst, AI/ML Engineer, Data Quality Analyst, AI Training Specialist, Data Validation Specialist",
  Location: "India",
  Timezone: "Asia/Kolkata",
};
export type Fields = Record<string, string>;
export type Row = { id: string; data: Fields; created_at: string };
export function options(t: string, k: string) {
  if (k === "Style") return "Warm|Concise|Formal|Confident";
  if (k === "Type") return t === "messages" ? types : "Invitation|Follow-up";
  if (k === "Priority") return "Normal|High|Low";
  if (k !== "Status") return "";
  return ["applications", "job_opportunities"].includes(t)
    ? stages
    : t === "follow_up_tasks"
      ? "Pending|Done|Closed"
      : t === "interview_records"
        ? "Scheduled|Completed|Cancelled"
        : t === "email_outreach"
          ? "Draft|Closed"
          : "New|Draft|Sent|Replied|Closed";
}
export function metrics(r: Record<string, Row[]>) {
  const sent = [...r.email_outreach, ...r.linkedin_outreach].filter(
      (x) => x.data.sent || ["Sent", "Replied"].includes(x.data.Status),
    ),
    replies = sent.filter((x) => x.data.Status === "Replied" || x.data.reply);
  return {
    "Jobs saved": r.job_opportunities.length,
    Applications: r.applications.filter((x) => x.data["Applied date"]).length,
    "Recruiters contacted": new Set(
      sent.map((x) => x.data.Recruiter || x.data.Email),
    ).size,
    "Emails sent": r.email_outreach.filter((x) => x.data.sent).length,
    Replies: replies.length,
    "Response rate": sent.length
      ? Math.round((100 * replies.length) / sent.length) + "%"
      : "—",
    Interviews: r.interview_records.filter((x) => x.data.Status !== "Cancelled")
      .length,
    "Pending tasks": r.follow_up_tasks.filter(
      (x) => x.data.Status === "Pending",
    ).length,
  };
}
