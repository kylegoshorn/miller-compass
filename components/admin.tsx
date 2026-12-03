"use client";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/client";
type Accounts = {
  teachers: {
    id: string;
    email: string;
    name: string;
    department: string;
    status: string;
    verified: boolean;
  }[];
  active: number;
  classes: number;
};
export function Admin() {
  const [d, set] = useState<Accounts | null>(null),
    [note, noteSet] = useState(""),
    [err, error] = useState("");
  async function refresh() {
    set(await api("workspace", { op: "admin_list" }));
  }
  useEffect(() => {
    refresh().catch((e) => error(message(e)));
  }, []);
  async function act(p: Record<string, unknown>) {
    try {
      error("");
      await api("workspace", p);
      await refresh();
      noteSet(
        p.op === "admin_invite"
          ? "Invitation recorded. The teacher can register with that address."
          : "Account updated.",
      );
    } catch (e) {
      error(message(e));
    }
  }
  return (
    <div className="stack">
      <p className="muted">
        Approve verified NEMS staff and manage access. Confirm each teacher’s
        identity before approval.
      </p>
      {err && (
        <div role="alert" className="error">
          {err}
        </div>
      )}
      {note && (
        <div role="status" className="notice">
          {note}
        </div>
      )}
      {d && (
        <>
          <div className="grid3 stats">
            {[
              [d.teachers.length, "Registered teachers"],
              [d.active, "Active sessions"],
              [d.classes, "Active classes"],
            ].map(([n, l]) => (
              <div key={l} className="tile">
                <strong>{n}</strong>
                <span>{l}</span>
              </div>
            ))}
          </div>
          <form
            className="panel fields"
            onSubmit={(e) => {
              e.preventDefault();
              void act({
                op: "admin_invite",
                ...Object.fromEntries(new FormData(e.currentTarget)),
              });
            }}
          >
            <label>
              Invite a school email
              <input type="email" name="email" required />
            </label>
            <div>
              <button className="button gold">Allow registration</button>
            </div>
          </form>
          <div className="panel">
            <h3>Teacher accounts</h3>
            {d.teachers.map((t) => (
              <div className="rowitem" key={t.id}>
                <div>
                  <b>{t.name}</b>
                  <small>
                    {t.email} ·{" "}
                    {t.verified ? "Email verified" : "Awaiting verification"} ·{" "}
                    {t.status}
                  </small>
                </div>
                <div className="actions">
                  {t.status !== "approved" && (
                    <button
                      className="chipbtn"
                      disabled={!t.verified}
                      onClick={() =>
                        act({
                          op: "admin_status",
                          id: t.id,
                          status: "approved",
                        })
                      }
                    >
                      Approve
                    </button>
                  )}
                  {t.status === "approved" && (
                    <button
                      className="plain"
                      onClick={() => {
                        if (confirm("Disable access for this teacher?"))
                          void act({
                            op: "admin_status",
                            id: t.id,
                            status: "disabled",
                          });
                      }}
                    >
                      Disable
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
