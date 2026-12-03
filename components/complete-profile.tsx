"use client";
import { useState } from "react";
import { api, message } from "@/lib/client";
import type { Teacher } from "@/lib/model";
export function CompleteProfile({
  teacher,
  refresh,
}: {
  teacher: Teacher;
  refresh: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  return (
    <form
      className="panel fields"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(
            "profile",
            Object.fromEntries(new FormData(e.currentTarget)),
          );
          await refresh();
        } catch (err) {
          setError(message(err));
        }
      }}
    >
      <h2>Finish your teacher profile</h2>
      <p>{teacher.email}</p>
      <div className="grid2">
        <label>
          First name
          <input
            name="first_name"
            maxLength={60}
            defaultValue={teacher.first_name}
            required
          />
        </label>
        <label>
          Last name
          <input
            name="last_name"
            maxLength={60}
            defaultValue={teacher.last_name === "—" ? "" : teacher.last_name}
            required
          />
        </label>
      </div>
      <label>
        Subject or department
        <input name="department" maxLength={100} required />
      </label>
      <label>
        Grade levels (optional)
        <input name="grades" maxLength={80} />
      </label>
      <button className="button gold">Request administrator approval</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
