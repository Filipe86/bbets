# BBets backend architecture

This document describes the current Firebase Functions implementation in this
repository, with emphasis on the Telegram bot integration in
`bbets-ai-bot-api`. It reflects the current behavior: `/tip` publishes to the
tips channel, while `/analisar` returns results only to the chat that requested
them.

## System overview

```mermaid
flowchart LR
  person["User or operator"]
  telegram["Telegram Bot API"]
  function["Firebase HTTPS function<br/>bbetsAiBotApi"]
  secrets["Firebase Secret Manager"]
  router["Telegram update handler"]
  zulubet["Zulubet HTML page"]
  gemini["Gemini API<br/>Google Search grounding"]
  channel["BBets tips channel"]
  firestore[("Cloud Firestore<br/>tips collection")]
  auth["bbetsAuthApi<br/>separate health-check function"]

  person -->|"commands and replies"| telegram
  telegram -->|"POST update + secret header"| function
  secrets -.->|"webhook secret, bot token,<br/>Gemini API key"| function
  function --> router
  router -->|"GET dated tips page"| zulubet
  router -->|"generateContent"| gemini
  router -->|"sendMessage: /tip only"| telegram
  telegram -->|"publish /tip"| channel
  router -->|"save /tip metadata"| firestore
  router -->|"analysis / prompts / confirmations"| telegram
  auth -.->|"independent endpoint"| person
```

### Components and responsibilities

| Component | Responsibility |
| --- | --- |
| `bbetsAiBotApi` | Public Firebase Functions v2 HTTPS endpoint; validates webhook requests, maps updates, and dispatches application messages. |
| `CommandController` | Routes mapped messages to command-specific controllers and formats user-facing responses. |
| `DefaultCommandService` | Executes validated tip and analysis commands using injected business services and repository contracts. |
| `MatchAnalysisCoordinator` | Fetches match data through `MatchPageRepository`, parses/selects candidates, and coordinates analysis. |
| `MatchAnalysisProviderService` | Adds domain outcome probabilities to an estimate from `MatchAnalysisRepository`. |
| Repository adapters | Own Firestore persistence and HTTP integrations; concrete adapters are wired only by `composition.ts`. |
| Firebase Secret Manager | Supplies `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_BOT_TOKEN`, and `GEMINI_API_KEY` to the deployed function. |
| Cloud Firestore | Stores metadata for tips published by `/tip` in the `tips` collection. |
| `bbetsAuthApi` | Separate function codebase. It currently returns a static `{ "status": "ok" }` response and is not part of Telegram or Gemini processing. |

The AI bot function initializes Firebase Admin once at startup. Firebase's
public HTTPS endpoint terminates TLS. The function itself is configured for at
most one instance and one concurrent request; the root function setting of ten
instances applies to functions without a narrower per-function setting.

## MVC class diagram

The diagram shows application contracts and their production adapters. Data
models are omitted because they are values passed across these relationships.

```mermaid
classDiagram
  class CommandController
  class CommandService {
    <<interface>>
    +publishTip(command)
    +analyzeMatches(command)
  }
  class DefaultCommandService
  class MatchAnalysisService {
    <<interface>>
    +analyzeMatchesForDate(date)
  }
  class MatchAnalysisCoordinator
  class MatchAnalysisProvider {
    <<interface>>
    +analyzeMatch(homeTeam, awayTeam, league, date)
  }
  class MatchAnalysisProviderService
  class TipRepository {
    <<interface>>
    +publish(tip)
  }
  class MatchPageRepository {
    <<interface>>
    +fetchMatchPage(date)
  }
  class MatchAnalysisRepository {
    <<interface>>
    +estimateMatch(homeTeam, awayTeam, league, date)
  }
  class MessageNotifier {
    <<interface>>
    +maxMessageLength
    +send(chatId, text)
  }
  class FirestoreTipRepository
  class ZulubetMatchPageRepository
  class GeminiMatchAnalysisRepository
  class TextGenerationRepository {
    <<interface>>
    +generate(systemPrompt, userPrompt)
  }
  class GeminiAnalysisApiRepository
  class TelegramApiNotifier

  CommandController --> CommandService
  CommandController --> MessageNotifier
  DefaultCommandService ..|> CommandService
  DefaultCommandService --> TipRepository
  DefaultCommandService --> MatchAnalysisService
  MatchAnalysisCoordinator ..|> MatchAnalysisService
  MatchAnalysisCoordinator --> MatchPageRepository
  MatchAnalysisCoordinator --> MatchAnalysisProvider
  MatchAnalysisProviderService ..|> MatchAnalysisProvider
  MatchAnalysisProviderService --> MatchAnalysisRepository
  GeminiMatchAnalysisRepository --> TextGenerationRepository
  GeminiAnalysisApiRepository ..|> TextGenerationRepository
  FirestoreTipRepository ..|> TipRepository
  ZulubetMatchPageRepository ..|> MatchPageRepository
  GeminiMatchAnalysisRepository ..|> MatchAnalysisRepository
  TelegramApiNotifier ..|> MessageNotifier
```

## Webhook boundary and request lifecycle

Telegram sends a JSON update to the function with the
`X-Telegram-Bot-Api-Secret-Token` header. The handler processes checks in this
order:

1. Accept only `POST`; other methods get `405`.
2. Reject a raw body larger than 64 KiB with `413`.
3. Check that the configured webhook secret matches the required
   32–256-character letters/digits/underscore/hyphen format.
4. Compare the incoming secret header in constant time; missing or incorrect
   values get `401`.
5. Apply a one-request-per-second in-memory guard; limited requests get `429`
   and `Retry-After: 1`.
6. Validate the Telegram update shape; invalid updates get `400`.
7. Check the Telegram bot token format, then dispatch the update.
8. Return `200` only after downstream Telegram, Zulubet, Gemini, and/or
   Firestore work for that update has completed.

The in-memory rate limit is per warm instance, not a global distributed limit.
It resets when an instance restarts. Firebase's `maxInstances: 1` and
`concurrency: 1` are capacity controls; they do not prevent traffic from
reaching the public endpoint.

## Telegram command behavior

The command is taken from the first whitespace-delimited token, lowercased,
and any `@botname` suffix is removed. Supported routing is:

| Input | Behavior |
| --- | --- |
| `/tip <text>` | Publishes the supplied text to the tips channel. |
| Reply to a text/caption with `/tip` | Publishes the replied-to text or caption. Text after `/tip`, if present, takes precedence over the reply. |
| `/tip` with no usable content | Sends instructions to the requesting chat; does not publish. |
| `/analisar [date]` | Acknowledges, analyzes the date, then sends one result message per selected game to the requesting chat. It does not broadcast the analysis to the tips channel. |
| `/relatorio` | Sends an acknowledgement only; a report-generation workflow is not currently implemented. |
| Other text or commands | Sends the unrecognized-command response; does not publish a tip. |

For `/tip`, an EV/Kelly percentage line matching the service's supported
format is removed and repeated blank lines are collapsed. The resulting
message is prefixed with `⚽️ BBets AI Tips`. The full channel message must fit
Telegram's 4096-character limit.

The bot posts the tip to Telegram first. After Telegram confirms the post, it
adds the submitted text and metadata (`telegramUpdateId`, source chat/message
IDs, channel ID, and server timestamp) to Firestore. It then confirms
publication in the requesting chat. These two external side effects are not an
atomic transaction: if Firestore or the final confirmation fails after the
channel post, Telegram may retry the webhook and a duplicate channel post is
possible. The stored update ID is not currently used for deduplication.

## `/analisar` options and processing

### Date input options

| Invocation | Date used |
| --- | --- |
| `/analisar` | Current UTC date. |
| `/analisar YYYY-MM-DD` | The specified valid date. |
| `/analisar DD/MM/YYYY` | The specified valid date. |
| `/analisar DD-MM-YYYY` | The specified valid date. |
| More than one argument or an invalid date | Sends a date-format error and stops before analysis. |

The Zulubet URL is constructed as
`https://www.zulubet.com/tips-DD-MM-YYYY.html`. The response must be successful
and no larger than 2 MiB.

### Candidate selection and output

The parser extracts single-outcome `1`, `X`, and `2` tips from match rows with
valid probabilities and average odds. Combined outcomes are excluded. It
calculates the market overround and normalized fair probability from the three
average odds, expected value, and quarter-Kelly value. The expected-value
expression is equivalent to `model probability * offered odds - 1`.

The service selects **all** matches above each strict threshold:

- Expected value greater than 5%.
- Average odds greater than 1.8.
- Model probability greater than 52%.

If no match meets all three thresholds, it selects up to five candidates with
the smallest normalized distance from those thresholds. It then asks Gemini to
analyze every selected match concurrently. If any selected match fails
analysis, the overall analysis fails rather than returning a partial list.

Gemini is configured with `gemini-3.5-flash-lite`, Google Search grounding,
temperature `0.1`, and JSON response mode. The Portuguese prompt requests
home/away expected goals and a short contextual summary, and instructs the
model not to invent recent facts. The response is checked for numeric xG values
in `(0, 5]` and a non-empty summary. A Poisson model, 0.35 home advantage, and
Dixon–Coles rho of `-0.1` produce 1/X/2 probabilities; the Telegram card
shows only the probability corresponding to the selected tip.

Results are split into one Telegram message per game. Analysis messages go to
the requesting chat only; successful `/analisar` runs do not publish to the
configured tips channel. If Zulubet, Gemini, parsing, or formatting fails, the
requesting chat receives a generic retry-later message and no analysis tips
are published.

## Sequence diagrams

### Current MVC analysis request flow

```mermaid
sequenceDiagram
  actor User
  participant Transport as HTTPS controller
  participant Validator as Inbound validator
  participant Composition as Composition root
  participant Controller as CommandController
  participant Commands as DefaultCommandService
  participant Coordinator as MatchAnalysisCoordinator
  participant Page as MatchPageRepository
  participant Analysis as MatchAnalysisProviderService
  participant Estimate as MatchAnalysisRepository
  participant Notifier as MessageNotifier

  User->>Transport: POST update
  Transport->>Validator: Validate and map external payload
  Validator-->>Transport: InboundMessage
  Transport->>Composition: Wire concrete adapters
  Composition-->>Transport: CommandController
  Transport->>Controller: Handle message
  Controller->>Notifier: Send acknowledgement
  Controller->>Commands: Analyze matches
  Commands->>Coordinator: Analyze date
  Coordinator->>Page: Fetch match page
  Page-->>Coordinator: Page content
  loop Selected candidates
    Coordinator->>Analysis: Estimate match
    Analysis->>Estimate: Request match estimate
    Estimate-->>Analysis: Validated estimate
    Analysis-->>Coordinator: Estimate and calculated probabilities
  end
  Coordinator-->>Commands: MatchAnalysisReport
  Commands-->>Controller: MatchAnalysisReport
  Controller->>Notifier: Send formatted result messages
  Transport-->>User: HTTP acknowledgement
```

### Webhook authentication and dispatch

```mermaid
sequenceDiagram
  actor User
  participant TG as Telegram Bot API
  participant FN as Firebase HTTPS function
  participant SM as Secret Manager
  participant Handler as Telegram update service

  User->>TG: Send bot command/message
  TG->>FN: POST JSON update + secret-token header
  FN->>FN: Check method and 64 KiB body limit
  FN->>SM: Read configured webhook secret
  alt Invalid/missing webhook secret configuration
    FN-->>TG: 500 configuration error
  else Header does not match configured secret
    FN-->>TG: 401 unauthorized
  else Authenticated request
    FN->>FN: Apply per-instance rate limit
    alt Rate limit exceeded
      FN-->>TG: 429 + Retry-After: 1
    else Within rate limit
      FN->>FN: Validate Telegram update and bot token
      alt Invalid update
        FN-->>TG: 400 invalid update
      else Valid update
        FN->>Handler: Dispatch command
        Handler-->>FN: Complete downstream work
        FN-->>TG: 200 {status: ok}
      end
    end
  end
```

### `/tip`: inline text, replied-to message, or missing content

```mermaid
sequenceDiagram
  actor User
  participant TG as Telegram
  participant FN as Firebase function
  participant Handler as Update service
  participant Channel as Tips channel
  participant DB as Firestore

  alt Inline content
    User->>TG: /tip <text>
    TG->>FN: Webhook update
    FN->>Handler: Dispatch /tip
    Handler->>Handler: Use text after command
  else Reply content
    User->>TG: Reply to text/caption with /tip
    TG->>FN: Webhook update with reply_to_message
    FN->>Handler: Dispatch /tip
    Handler->>Handler: Use replied-to text or caption
  else No content
    User->>TG: /tip
    TG->>FN: Webhook update
    FN->>Handler: Dispatch /tip
    Handler-->>TG: Ask for content or a reply
  end

  opt Content was supplied
    Handler->>Handler: Prefer inline content; clean EV/Kelly line
    alt Message exceeds 4096 characters
      Handler-->>TG: Send size-limit response to requesting chat
    else Valid length
      Handler->>Channel: Send prefixed tip
      Channel-->>Handler: Telegram API confirms publication
      Handler->>DB: Save text, IDs, channel, server timestamp
      DB-->>Handler: Save succeeds
      Handler-->>TG: Confirm publication in requesting chat
    end
  end
```

### `/analisar`: date options, selection, and success/failure

```mermaid
sequenceDiagram
  actor User
  participant TG as Telegram
  participant FN as Firebase function
  participant Handler as Update service
  participant Z as Zulubet
  participant Gemini as Gemini API + Search

  alt No date argument
    User->>TG: /analisar
    TG->>FN: Webhook update
    FN->>Handler: Dispatch /analisar; use current UTC date
  else Valid date argument
    User->>TG: /analisar YYYY-MM-DD, DD/MM/YYYY, or DD-MM-YYYY
    TG->>FN: Webhook update
    FN->>Handler: Dispatch /analisar; parse date
  else Invalid or multiple date arguments
    User->>TG: /analisar <invalid arguments>
    TG->>FN: Webhook update
    FN->>Handler: Parse date arguments
    Handler-->>TG: Send date-format error; stop
  end

  opt Date accepted
    Handler-->>TG: Send acknowledgement
    Handler->>Z: GET dated tips HTML
    Z-->>Handler: HTML match rows
    Handler->>Handler: Parse valid single-outcome candidates
    alt Candidates meet all thresholds
      Handler->>Handler: Select every qualifying match
    else No candidates meet all thresholds
      Handler->>Handler: Select up to five nearest candidates
    end
    par One Gemini request per selected match
      Handler->>Gemini: xG + summary request with Google Search
      Gemini-->>Handler: JSON analysis
    and Concurrent match requests
      Handler->>Gemini: Analyze other selected matches
      Gemini-->>Handler: JSON analyses
    end
    alt All analyses and formatting succeed
      Handler-->>TG: Send one message per game to requesting chat
    else Zulubet, Gemini, parsing, or formatting fails
      Handler-->>TG: Send generic retry-later response to requesting chat
    end
    Note over Handler,TG: /analisar does not broadcast results to the tips channel
  end
```

### Deployment and local development options

```mermaid
sequenceDiagram
  actor Operator
  participant CLI as Firebase CLI
  participant Cloud as Firebase Functions
  participant SM as Secret Manager
  participant Telegram
  participant Emulator as Local Functions emulator

  alt Production deployment
    Operator->>CLI: Set TELEGRAM_WEBHOOK_SECRET, TELEGRAM_BOT_TOKEN, GEMINI_API_KEY
    CLI->>SM: Store function secrets
    Operator->>CLI: Deploy bbets-ai-bot-api
    CLI->>CLI: Run predeploy lint and TypeScript build
    CLI->>Cloud: Deploy public HTTPS function
    Operator->>Telegram: Configure webhook URL + same secret_token
    Telegram->>Cloud: Deliver updates with secret-token header
    Cloud->>SM: Inject secrets for function runtime
  else Local emulator
    Operator->>Operator: Create bbets-ai-bot-api/.secret.local
    Operator->>CLI: Run npm --prefix bbets-ai-bot-api run serve
    CLI->>CLI: Build and start selected Functions emulator
    Operator->>Emulator: Send POST update with secret-token header
    Emulator-->>Operator: Return local webhook response
  end
```

## Configuration and deployment

The Firebase project configuration has two Functions codebases. The AI bot
codebase runs Node.js 24 and has predeploy lint and TypeScript build steps.
Production secrets are configured separately:

```sh
firebase functions:secrets:set TELEGRAM_WEBHOOK_SECRET
firebase functions:secrets:set TELEGRAM_BOT_TOKEN
firebase functions:secrets:set GEMINI_API_KEY
firebase deploy --only bbets-ai-bot-api
```

After deployment, set Telegram's webhook URL to the generated public HTTPS
endpoint and configure `secret_token` to exactly match
`TELEGRAM_WEBHOOK_SECRET`. Telegram should deliver message updates; the current
README recommends `allowed_updates: ["message"]`.

For local development, `npm --prefix bbets-ai-bot-api run serve` builds the
TypeScript and starts the AI bot Functions emulator. The emulator can use
Application Default Credentials to access Secret Manager. Alternatively,
create `bbets-ai-bot-api/.secret.local` with the three secret names above;
this file is ignored by Git and must not be committed. Include the same webhook
secret in the test request's `X-Telegram-Bot-Api-Secret-Token` header.

## Limits and failure semantics

| Boundary | Current limit or behavior |
| --- | --- |
| Incoming webhook body | 64 KiB maximum. |
| Telegram text and outgoing messages | 4096 characters. Analysis is split per game; an individual oversized game fails formatting. |
| Zulubet response | 2 MiB maximum; HTTP request timeout is 20 seconds. |
| Gemini request | 30-second timeout per selected match. |
| Telegram Bot API request | 10-second timeout. |
| Firebase function | 540-second timeout, one instance, one concurrent request. |
| Secret lookup/configuration | Missing or malformed webhook/bot credentials cause an explicit error response; Gemini key absence causes analysis failure and a user-facing retry-later response. |
| Partial `/analisar` results | Not returned: all selected Gemini analyses must succeed to format the analysis. |
| `/tip` publish and Firestore save | Sequential but not atomic; a retry after publication can duplicate the Telegram post. |

The function's successful webhook response comes after downstream work. This
keeps Telegram from treating a still-running analysis as completed, but a
failed Telegram send or Firestore operation can cause a non-success webhook
response after earlier side effects have already happened. There is currently
no queue, durable retry workflow, per-update deduplication, or global
distributed rate limiter.

## Related documentation

The operational setup and command summary are also documented in
[`bbets-ai-bot-api/README.md`](../bbets-ai-bot-api/README.md).
