/**
 * Whether a failure is the model account's, not the request's: out of
 * credit or quota (2026-12-13), rate limited, or the key refused. The jobs
 * pipeline tries such a post again next run; Pathways says it can't answer
 * for now instead of "try again in a moment".
 */
export const accountProblem = (message: string) =>
  /quota|billing|credit|rate.?limit|too many requests|unauthori[sz]ed|invalid.?api.?key|\b(401|429)\b/i.test(
    message
  );
