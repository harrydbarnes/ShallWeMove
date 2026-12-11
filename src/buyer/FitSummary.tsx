import { FitScoreResult, WantImportance } from "../types/wants";

const importance: Record<WantImportance, number> = {
  deal_breaker: 0,
  must_have: 1,
  important: 2,
  nice_to_have: 3,
  dont_care: 4,
};

export function FitSummary({ score }: { score: FitScoreResult }) {
  const met = score.evaluations.filter((item) => item.status === "met");
  const failed = score.evaluations.filter((item) => item.status === "failed");
  const unknown = score.evaluations.filter((item) => item.status === "unknown");
  const ordered = [...score.evaluations].sort(
    (a, b) => importance[a.importance] - importance[b.importance],
  );
  return (
    <div aria-label="Match breakdown">
      {!score.totalCount ? (
        <p>Set your priorities to see a match score.</p>
      ) : !score.knownCount ? (
        <p>
          Match score unavailable: all {score.totalCount} priorities need
          checking.
        </p>
      ) : (
        <p>
          <strong>{score.overallScore}/100 match</strong> · Based on{" "}
          {score.knownCount} of {score.totalCount} priorities (
          {score.coveragePercent}% by importance).
        </p>
      )}
      {score.totalCount > 0 && (
        <>
          <p>
            {met.length} met · {failed.length} not met · {unknown.length} to
            check
          </p>
          {(
            [
              ["Met", "met"],
              ["Not met", "failed"],
              ["To check", "unknown"],
            ] as const
          ).map(([label, status]) => {
            const matches = ordered.filter((item) => item.status === status);
            return matches.length ? (
              <p key={status}>
                <strong>{label}:</strong>{" "}
                {matches
                  .slice(0, 2)
                  .map((item) => item.title)
                  .join(", ")}
                {matches.length > 2 ? ` and ${matches.length - 2} more` : ""}
              </p>
            ) : null;
          })}
          <p>
            Score uses known details, weighted by importance. Unconfirmed
            details are excluded; a high score with low coverage needs checking.
          </p>
          <details>
            <summary>Why this score?</summary>
            <ul>
              {ordered.map((item) => (
                <li key={item.criterionId}>
                  <strong>
                    {item.status === "met"
                      ? "Met"
                      : item.status === "failed"
                        ? "Not met"
                        : "To check"}
                    : {item.title}
                  </strong>{" "}
                  ({item.importance.replace(/_/g, " ")}) · {item.detail}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  );
}
