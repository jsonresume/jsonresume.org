import {
  Config,
  Context,
  Duration,
  Effect,
  Layer,
  Option,
  Redacted,
  Schedule,
  Semaphore,
} from 'effect';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientError,
  HttpClientRequest,
} from 'effect/http';

/**
 * Resend allows a few requests a second per account: sent one at a time this
 * far apart, and a refused one (429) retried, a batch like the monthly
 * report (59 in 4s on 2026-12-01, 20 refused) all arrives.
 */
export const SEND_GAP = Duration.millis(600);
const RETRY = Schedule.exponential(Duration.seconds(1));
const refused = (error: unknown) =>
  error instanceof HttpClientError.HttpClientError &&
  error.response?.status === 429;

/**
 * Resend's own words on a refused send (`{ name, message }`), cut short: a
 * 422 alone said nothing of why one address was refused four times
 * (2026-12-17) while every other sign-up's mail went out.
 */
const reasonOf = (error: unknown): Effect.Effect<string> =>
  error instanceof HttpClientError.HttpClientError && error.response
    ? error.response.text.pipe(
        Effect.map((body) => body.slice(0, 300)),
        // The caller (a sign-up, a reset) waits on this: never long.
        Effect.timeout(Duration.seconds(3)),
        Effect.catch(() => Effect.succeed(''))
      )
    : Effect.succeed('');

/**
 * What came of a send: taken by the provider; refused, the provider saying
 * no to this mail (a 4xx other than auth or rate limit: the address); or
 * failed for any other reason (an outage, a bad key), worth another try.
 */
export type Delivery = 'sent' | 'refused' | 'failed';

const deliveryOf = (error: unknown): Delivery => {
  const status =
    error instanceof HttpClientError.HttpClientError
      ? error.response?.status ?? 0
      : 0;
  return status >= 400 && status < 500 && ![401, 403, 429].includes(status)
    ? 'refused'
    : 'failed';
};

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Extra headers, such as List-Unsubscribe. */
  headers?: Record<string, string>;
}

/**
 * Sends email. With RESEND_API_KEY set it goes through Resend; without, the
 * message (links included) is logged, so sign-up still works on a server
 * that can't send mail yet, and `enabled` tells the pages to say so.
 */
export class Mailer extends Context.Service<
  Mailer,
  {
    readonly enabled: boolean;
    send(mail: Mail): Effect.Effect<void>;
    /** As send, saying what came of it (see Delivery). */
    deliver(mail: Mail): Effect.Effect<Delivery>;
  }
>()('@repo/accounts/Mailer') {
  static readonly log = Layer.succeed(Mailer, Mailer.of(logMailer()));

  static readonly layer = Layer.unwrap(
    Effect.gen(function* () {
      const key = yield* Config.option(Config.Redacted('RESEND_API_KEY'));
      const from = yield* Config.String('MAIL_FROM').pipe(
        Config.withDefault('JSON Resume <no-reply@jsonresume.org>')
      );
      if (Option.isNone(key)) return Mailer.log;
      return Layer.effect(Mailer, resendMailer(key.value, from)).pipe(
        Layer.provide(FetchHttpClient.layer)
      );
    })
  );
}

/** Sending through Resend with the HTTP client given (tests pass a fake). */
export const resendMailer = (key: Redacted.Redacted, from: string) =>
  Effect.gen(function* () {
    const client = HttpClient.filterStatusOk(yield* HttpClient.HttpClient);
    const turns = yield* Semaphore.make(1);
    const deliver = (mail: Mail) =>
      HttpClientRequest.post('https://api.resend.com/emails').pipe(
        HttpClientRequest.bearerToken(Redacted.value(key)),
        HttpClientRequest.bodyJsonUnsafe({ from, ...mail }),
        client.execute,
        Effect.retry({ schedule: RETRY, times: 4, while: refused }),
        Effect.as<Delivery>('sent'),
        Effect.ensuring(Effect.sleep(SEND_GAP)),
        turns.withPermits(1),
        // A failed send is logged; the person can ask for another link.
        Effect.catch((error) =>
          Effect.flatMap(reasonOf(error), (reason) =>
            Effect.as(
              Effect.logError('Email failed to send', {
                to: mail.to,
                error: String(error),
                reason,
              }),
              deliveryOf(error)
            )
          )
        )
      );
    return Mailer.of({
      enabled: true,
      deliver,
      send: (mail) => Effect.asVoid(deliver(mail)),
    });
  });

/** No provider: each mail logged (links included) and counted as handed on. */
function logMailer() {
  const deliver = (mail: Mail) =>
    Effect.as(
      Effect.logWarning(
        'Email not sent: no provider configured (RESEND_API_KEY)',
        {
          to: mail.to,
          subject: mail.subject,
          text: mail.text,
        }
      ),
      'sent' as const
    );
  return {
    enabled: false,
    deliver,
    send: (mail: Mail) => Effect.asVoid(deliver(mail)),
  };
}

/**
 * A mailer that keeps what it is given, for tests; addresses in `refuse`
 * are refused, as a provider refuses an address it won't deliver to.
 */
export const keepingMailer = (
  mail: Array<Mail>,
  refuse: ReadonlySet<string> = new Set()
) => {
  const deliver = (m: Mail) =>
    Effect.sync(() => {
      if (refuse.has(m.to)) return 'refused' as const;
      mail.push(m);
      return 'sent' as const;
    });
  return Mailer.of({
    enabled: true,
    deliver,
    send: (m) => Effect.asVoid(deliver(m)),
  });
};
