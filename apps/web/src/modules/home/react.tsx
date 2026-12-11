import { appFailure } from "@keel/core/errors";
import type { FC } from "react";
import { useRef } from "react";
import { copy } from "../../copy.ts";
import { SignOutButton, SignOutError } from "../session/public.ts";
import { inboxApi } from "./redux.ts";

const words = copy.inbox;
const Failure: FC<{ error: unknown }> = ({ error }) => {
  return error ? (
    <p role="alert">{appFailure(error, words.failure).detail}</p>
  ) : null;
};
const QuestionCard: FC<{ reference: string }> = ({ reference }) => {
  const { item } = inboxApi.useInboxQuery(undefined, {
    selectFromResult: ({ data }) => ({
      item: data?.requests.find((r) => r.reference === reference),
    }),
  });
  const [answer, state] = inboxApi.useAnswerMutation();
  if (!item) {
    return null;
  }
  return (
    <article className="card">
      <p className="source">{item.source}</p>
      <h3>{item.title}</h3>
      <p className="prose">{item.question}</p>
      {item.answer !== null ? (
        <blockquote className="prose">{item.answer}</blockquote>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("answer");
            if (typeof value === "string" && value.trim()) {
              void answer({ reference, answer: value.trim() });
            }
          }}
        >
          <label>
            {words.reply}
            <textarea name="answer" required maxLength={12000} rows={3} />
          </label>
          <button type="submit" disabled={state.isLoading}>
            {words.send}
          </button>
          <Failure error={state.error} />
        </form>
      )}
    </article>
  );
};
const ConnectionPanel: FC = () => {
  const { data } = inboxApi.useInboxQuery();
  const [create, issued] = inboxApi.useConnectAgentMutation();
  const [revoke, removal] = inboxApi.useRevokeAgentMutation();
  const attempt = useRef({ id: crypto.randomUUID(), label: "" });
  return (
    <aside>
      <h2>{words.agents}</h2>
      {!data?.connections.length && <p>{words.emptyAgents}</p>}
      <ul>
        {data?.connections.map((agent) => (
          <li key={agent.id}>
            <span>{agent.label}</span>
            {agent.revoked ? (
              <small>{words.revoked}</small>
            ) : (
              <button
                className="quiet"
                type="button"
                disabled={removal.isLoading}
                onClick={() => {
                  issued.reset();
                  void revoke(agent.id);
                }}
              >
                {words.revoke}
              </button>
            )}
          </li>
        ))}
      </ul>
      <Failure error={removal.error} />
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const label = new FormData(form).get("label");
          if (typeof label !== "string" || !label.trim()) {
            return;
          }
          if (attempt.current.label !== label) {
            attempt.current = { id: crypto.randomUUID(), label };
          }
          const outcome = await create({
            commandId: attempt.current.id,
            label: label.trim(),
          });
          if (outcome.data) {
            form.reset();
            attempt.current = { id: crypto.randomUUID(), label: "" };
          }
        }}
      >
        <label>
          {words.label}
          <input name="label" required maxLength={100} />
        </label>
        <button type="submit" disabled={issued.isLoading}>
          {words.create}
        </button>
      </form>
      <Failure error={issued.error} />
      {issued.data && (
        <section className="credential">
          <p>{words.save}</p>
          <label>
            {words.endpoint}
            <input readOnly value={issued.data.endpoint} />
          </label>
          <label>
            {words.token}
            <input readOnly value={issued.data.token} autoComplete="off" />
          </label>
          <button
            className="quiet"
            type="button"
            onClick={() => issued.reset()}
          >
            {words.dismiss}
          </button>
        </section>
      )}
    </aside>
  );
};
export const HomePage: FC = () => {
  const { data, error, isFetching, refetch } = inboxApi.useInboxQuery(
    undefined,
    { pollingInterval: 15000 },
  );
  const pending = data?.requests.filter((r) => r.status === "pending") ?? [];
  const answered = data?.requests.filter((r) => r.status === "responded") ?? [];
  return (
    <main className="folio">
      <header>
        <strong>{words.brand}</strong>
        <SignOutButton />
      </header>
      <SignOutError />
      <div className="columns">
        <section>
          <div className="section-title">
            <h1>{words.title}</h1>
            <button
              className="quiet"
              type="button"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              {words.refresh}
            </button>
          </div>
          {error && <p role="alert">{appFailure(error, words.error).detail}</p>}
          {!data && isFetching && <p>{words.loading}</p>}
          {data && !pending.length && <p className="card">{words.empty}</p>}
          {pending.map((r) => (
            <QuestionCard key={r.reference} reference={r.reference} />
          ))}
          <h2>{words.history}</h2>
          {data && !answered.length && <p>{words.historyEmpty}</p>}
          {answered.map((r) => (
            <QuestionCard key={r.reference} reference={r.reference} />
          ))}
        </section>
        <ConnectionPanel />
      </div>
    </main>
  );
};
