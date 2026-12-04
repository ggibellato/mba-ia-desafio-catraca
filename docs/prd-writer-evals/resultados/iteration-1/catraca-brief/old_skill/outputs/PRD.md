# Catraca

## 1. Executive Summary

Catraca is a web-based event ticketing product for small and mid-sized venues. Organizers create events (name, start date and time, venue, capacity, price), publish them to a public showcase, sell one ticket per purchase, validate tickets at the door through a check-in field, follow sales on a per-event dashboard and, when needed, cancel an event with automatic refund or cancellation of every ticket. Participants create an account, buy tickets in the showcase with a card and see their tickets and codes in "Meus ingressos". External partners sell the same inventory through a fixed-contract REST API authenticated by an API key.

The core value is trustworthy inventory: a ticket occupies a seat the moment it is created, across both sales channels, so an event is never oversold — not even under simultaneous purchases — and every ticket ends in an unambiguous status (pendente, confirmado, recusado, cancelado, estornado). Payment runs through a payment gateway that answers asynchronously; in the product's default mode the gateway is simulated and its answer depends on the last four digits of the card number, which makes every payment path reproducible.

At a high level, a purchase reserves a seat atomically and is answered immediately with a pending ticket and its unique code; a background worker submits it to the gateway and moves it to confirmed (seat kept) or declined (seat released). Organizers work in a private area where each event has its own management page (edit, publish, cancel, check-in, dashboard), and only ever see their own events. The product runs locally with one command, with organizer accounts and the partner API key provided by seed data and documented in the README. The user interface is in Brazilian Portuguese and uses the exact messages fixed by business rules R01–R13; each rule is traced to the features below.

## 2. Problem and Opportunity

### The Problem

**Overselling under concurrent demand**
- When two channels (own showcase and partners) sell the same event, separate stock counts drift and the venue sells more tickets than seats.
- Simultaneous purchases of the last seat are the moment where naive "read count, then insert" logic fails; one oversold seat means a guest turned away at the door.
- Organizers compensate by holding back 5–10% of capacity as a buffer, losing that revenue on every sold-out event.

**Slow and uncertain payment confirmation**
- Card gateways answer in 2 to 40 seconds; a checkout that waits for the answer blocks the buyer and times out on slow responses.
- If the seat is only reserved after approval, a buyer can pay and still lose the seat to someone faster.
- Declined payments that keep holding a seat silently shrink sellable inventory.

**Fragile door validation**
- Paper lists and spreadsheets cannot tell a valid ticket from a reused, declined or foreign one in the 2–3 seconds a guest spends at the entrance.
- Reused codes (one screenshot shared among several people) are only detected when the room is already over capacity.

**Messy event cancellation**
- Cancelling an event means manually refunding paid tickets and voiding pending ones, one by one, while late gateway answers keep "confirming" tickets of an event that no longer exists.
- Without a clear status per ticket, organizers cannot answer "who was refunded?".

**No consolidated view and no isolation between organizers**
- Sales from the showcase and from partners are reported separately, so confirmed count, check-ins and revenue have to be reconciled by hand.
- On shared tools, an organizer who guesses another event's URL can see or change it.

### The Opportunity

- **Overselling → single seat ledger (F05):** one atomic reservation path shared by the showcase (F07) and the partner API (F09); pending and confirmed tickets both occupy seats, so occupied seats never exceed capacity, proven by a concurrency test.
- **Slow payment → reserve first, confirm asynchronously (F05, F06):** the purchase answers immediately with a pending ticket that already holds the seat; the gateway answer later confirms it or declines it and frees the seat. The simulated gateway makes every outcome and delay reproducible.
- **Fragile door validation → code-based check-in (F10):** each ticket has a unique 8-character code; the management page validates it with five ordered, unambiguous messages, including `Ingresso já utilizado` for reuse.
- **Messy cancellation → one irreversible action (F11):** within 10 seconds every confirmed ticket becomes refunded and every pending one becomes cancelled; gateway answers that arrive later are ignored.
- **No consolidated view → per-event dashboard (F12)** counting both channels with fixed definitions, revenue at the price paid at purchase time; **no isolation → organizer area scoped to the owner (F03)**, including direct URL access.

## 3. Target Audience

### Primary Users

**Visitor**
- Anyone without a session who browses the showcase of published events.
- Needs to see name, date, venue, price and seat availability before deciding to sign up.
- Is redirected to sign in or sign up when trying to buy.

**Participant**
- Creates their own account with name, e-mail and password; signs in and out.
- Buys one ticket per purchase with a 16-digit card and expects an immediate answer, even when the bank is slow.
- Needs "Meus ingressos" to show event, status and code of each ticket to present at the door.

**Organizer**
- Account provided by seed data; never signs up through the product.
- Creates, edits, publishes and cancels their own events, and runs the check-in at the entrance from the event's management page.
- Needs a reliable dashboard (confirmed, pending, check-ins, available seats, revenue, refunded) and the guarantee that other organizers cannot see or change their events.

**Partner (external system)**
- A reseller system that lists events on sale, buys tickets and polls ticket status through the partner API from scripts or the command line.
- Authenticates with the `X-Api-Key` header; depends on a fixed contract, stable error codes and string IDs.
- Its sales are not tied to participant accounts but count for capacity, dashboard, check-in and cancellation exactly like showcase sales.

### Behavioral Profile

- All human users access the product from a desktop or laptop browser in Portuguese; visual polish is not a criterion, clarity of status and messages is.
- Statuses are never inferred: users reload the page to see a status change (no real-time push).
- Users act on small numbers per event (capacities from 1 to a few thousand seats) and expect exact counts, never approximations.
- Correctness under concurrency and of every fixed message matters more than speed of navigation.

## 4. Objectives

### Product Objectives

1. **Guarantee** that occupied seats (pending + confirmed) never exceed an event's capacity across both sales channels, including under simultaneous purchases.
2. **Answer** every purchase without waiting for the payment gateway, and settle each ticket to its final status according to the gateway answer.
3. **Validate** tickets at the door with the five ordered check-in outcomes of R10 and prevent reuse.
4. **Propagate** an event cancellation to all of its tickets within 10 seconds, irreversibly.
5. **Honor** the partner API contract and organizer isolation exactly as specified, so that an external evaluator using the command line and the browser observes every rule R01–R13.

### Success Metrics

1. **Capacity guarantee:** 0 oversold seats in a concurrency test that fires 50 simultaneous purchases (mixed showcase and partner API) at an event with capacity 5, repeated 20 times; each run ends with exactly 5 occupied seats and 45 `sold_out`/`Ingressos esgotados` answers.
2. **Purchase responsiveness:** 95% of purchase requests (showcase and `POST /api/partner/events/{eventId}/purchases`) answered in under 1 second on a local machine, including with card endings `0003`/`0004` (gateway takes 30–40 s); 100% of tickets with endings `0001`–`0004` reach their expected final status within 45 seconds of purchase.
3. **Check-in correctness:** 100% of the 5 R10 scenarios return the exact expected message in an automated test suite, and a second check-in of the same code returns `Ingresso já utilizado` in 100% of attempts.
4. **Cancellation propagation:** in a test with 20 confirmed and 10 pending tickets, 100% reach refunded/cancelled within 10 seconds of the cancel action, and 0 tickets change status from gateway answers arriving after the cancellation.
5. **Contract and access compliance:** 100% of the partner API examples and error codes in the brief reproduced verbatim by automated contract tests; 0 successful accesses (view or action) by an organizer to another organizer's event management page, out of tests covering every management route; setup from a clean clone to a running product with seed data in at most 1 command and under 5 minutes.

## 5. User Stories

### F01. Project Foundation and Seed Data
- As the evaluator, I want to start the whole product locally with one documented command so that I can test it without manual setup.
- As the evaluator, I want the README to list the seeded organizer accounts and the partner API key so that I can sign in and call the API immediately.
- As the system, I want to create the seed organizer accounts and partner key idempotently on startup so that restarting never duplicates them.

### F02. Participant Accounts
- As a visitor, I want to sign up with name, e-mail and password so that I can buy tickets.
- As a participant, I want to sign in with e-mail and password so that I can access my tickets.
- As a participant, I want to sign out so that nobody else uses my session on a shared computer.
- As a visitor who clicked "Comprar", I want to return to the same event after signing in so that I can finish the purchase.

### F03. Organizer Area and Access Control
- As an organizer, I want to sign in with my seeded account so that I can manage my events.
- As an organizer, I want to see a list of only my events with their status so that I can open each one's management page.
- As an organizer, I want any attempt to open another organizer's event address to fail as "not found" so that my events stay private too.
- As a participant or visitor, I want to be stopped at the organizer area entrance so that I do not see internal pages.

### F04. Event Management
- As an organizer, I want to create an event with name, start date and time, venue, capacity and price so that it starts as a draft I can review.
- As an organizer, I want to edit an event's fields with the same validations so that I can fix mistakes before or after publishing.
- As an organizer, I want to publish a draft so that it appears in the showcase and in the partner API and starts selling.
- As an organizer, I want each event to have its own management page address so that I can bookmark it and use it at the door.
- As an organizer, I want a price change to apply only to new purchases so that tickets already sold keep the amount paid.

### F05. Seat Allocation and Ticket Issuance
- As the system, I want to reserve a seat and create a pending ticket in one atomic step so that occupied seats never exceed capacity under simultaneous purchases.
- As the system, I want to refuse a purchase with `sold_out` when no seat is available so that both channels report sold-out consistently.
- As the system, I want to give every ticket a unique 8-character code so that it can be validated at the door.
- As the system, I want to record the price in force at purchase time on each ticket so that revenue reflects the amount actually paid.
- As the system, I want to block a capacity reduction below occupied seats so that existing tickets are never left without a seat.

### F06. Simulated Payment Gateway
- As the system, I want to submit each new pending ticket to the gateway in the background so that the purchase answer never waits for the payment.
- As the system, I want to confirm the ticket when the gateway approves and decline it, releasing its seat, when the gateway declines so that inventory reflects real payments.
- As the evaluator, I want the gateway answer and delay to depend on the card's last four digits so that I can reproduce every payment scenario.
- As the system, I want to ignore a gateway answer for a ticket that is no longer pending so that cancelled or refunded tickets never change again.

### F07. Event Showcase and Storefront Purchase
- As a visitor, I want to see all published, non-cancelled events with date, venue, price and available seats so that I can choose one.
- As a participant, I want to buy one ticket by entering a 16-digit card number so that I get my ticket code right away.
- As a participant, I want to see `Ingressos esgotados` instead of the buy form when no seat is left, or as the answer when the last seat was taken during my attempt, so that I know why I cannot buy.
- As a participant, I want my card number validated before anything is created so that a typo does not hold a seat.

### F08. My Tickets
- As a participant, I want to see every ticket I bought with event name, event date, status label and code so that I can present the code at the door.
- As a participant, I want to reload the page and see the updated status so that I know whether my payment was approved.
- As a participant, I want to see only my own tickets so that my purchases stay private.

### F09. Partner API
- As a partner, I want to list events on sale with their available seats so that I can show them in my channel.
- As a partner, I want to buy one ticket for a buyer e-mail and card number and receive the ticket ID, code and `pending` status immediately so that my checkout does not block.
- As a partner, I want to query any ticket by ID, including showcase tickets, so that I can follow its status and check-in.
- As a partner, I want stable error codes (`unauthorized`, `invalid_request`, `event_not_available`, `sold_out`, `ticket_not_found`) in a fixed order so that my integration can react to each case.

### F10. Check-in
- As an organizer, I want to type or paste a ticket code on the event's management page and get one clear message so that I can let the guest in or not within seconds.
- As an organizer, I want a ticket that has already been checked in to be refused with `Ingresso já utilizado` so that a shared code cannot be used twice.
- As an organizer, I want codes from other events or unknown codes to be refused with `Ingresso inválido para este evento` so that guests at the wrong door are caught.

### F11. Event Cancellation
- As an organizer, I want to cancel a published event after an explicit confirmation so that I do not cancel by accident.
- As the system, I want to refund every confirmed ticket and cancel every pending ticket of the event within 10 seconds so that no ticket of a cancelled event remains valid.
- As an organizer, I want a cancelled event to leave the showcase and the partner API and to be locked against editing and republishing so that the cancellation is final.

### F12. Event Dashboard
- As an organizer, I want to see confirmed, pending, check-ins, available seats, revenue and refunded counts on the event's management page so that I know how the event is doing.
- As an organizer, I want the dashboard to include sales from both the showcase and the partner API so that I do not reconcile channels by hand.
- As an organizer, I want revenue to use the price paid at each purchase so that price changes do not distort past sales.

## 6. Functionalities

### F01. Project Foundation and Seed Data

**Provides:**
- Seeded organizer accounts: organizer ID, name, e-mail (used by F03)

**Capabilities:**
- The product starts locally with a single documented command that brings up the web application, the background worker and the database; no external service is required (deploy and non-local environments are out of scope).
- One relational database with transactional guarantees (row-level locking or equivalent atomic conditional update) is the single source of truth for events, tickets and accounts; this is the mechanism used by F05 to enforce R07.
- Session-based authentication with three roles: participant, organizer, and anonymous visitor. Sessions expire after 8 hours of inactivity. Passwords are stored only as salted hashes (bcrypt/argon2 class).
- Partner API authentication middleware for every `/api/partner/*` route: reads the `X-Api-Key` header and compares it to the seeded key; missing or invalid key returns `401` with `{"error":"unauthorized"}` before any other validation.
- Seed data, applied idempotently on every startup (matching by e-mail/key, never duplicating):
  - 2 organizer accounts (e.g., "Organizadora Um" `org1@catraca.local` and "Organizador Dois" `org2@catraca.local`), each with a documented password, so that R13 isolation can be tested.
  - 1 partner API key (a fixed 32-character string documented in the README).
- README sections: prerequisites, the start command, URLs (showcase, sign-in, organizer area), seed credentials, partner API key, `curl` examples for the three partner routes, the card-ending table of the simulated gateway, and how to run the test suite including the concurrency test.
- IDs are strings with a type prefix and 8 random lowercase alphanumeric characters: `evt_xxxxxxxx` for events, `tkt_xxxxxxxx` for tickets.
- Monetary values are stored as integer cents; the UI displays them as `R$ 1.234,56`. Date-times are stored with offset and displayed in `America/Sao_Paulo` as `dd/mm/aaaa HH:mm`.
- UI language: Brazilian Portuguese, using the exact messages fixed by the rules.

**Experience:**
- After running the start command, the console prints the showcase URL and the message "Catraca pronto em http://localhost:<porta>".
- Every page shares a header with the product name linking to the showcase and, on the right, "Entrar" / "Criar conta" (visitor), "Meus ingressos" / "Sair" (participant) or "Meus eventos" / "Sair" (organizer).
- Unknown URLs show a "Página não encontrada" page with a link back to the showcase.

### F02. Participant Accounts

**Provides:**
- Participant account: participant ID, name, e-mail (used by F07, F08)

**Capabilities:**
- Sign-up fields: name (2–100 characters, trimmed), e-mail (valid format, max 254 characters, stored lowercased, unique across all accounts including organizers), password (8–72 characters) and password confirmation.
- Sign-up creates only participant accounts; organizer accounts can never be created through the product.
- A single sign-in page (`/entrar`) serves participants and organizers; after sign-in, participants land on the page they came from (or the showcase) and organizers land on "Meus eventos".
- Sign-in accepts e-mail (case-insensitive) and password; after 5 failed attempts for the same e-mail within 15 minutes, sign-in for that e-mail is blocked for 15 minutes.
- Sign-out ends the session immediately and returns to the showcase.
- A successful sign-up signs the participant in automatically.

**Experience:**
- Sign-up form (`/criar-conta`) with fields in order: Nome, E-mail, Senha, Confirmar senha, and a "Criar conta" button. Validation runs on submit; each invalid field shows its message below it and keeps the typed values (except passwords).
- Messages: "Informe seu nome", "E-mail inválido", "Este e-mail já está cadastrado", "A senha deve ter entre 8 e 72 caracteres", "As senhas não coincidem".
- Sign-in form: E-mail, Senha, "Entrar" button, link "Criar conta". A wrong e-mail or password shows the single generic message "E-mail ou senha inválidos".
- When a visitor clicks "Comprar" on an event, they are sent to sign-in with a return address to that event; after sign-in or sign-up they come back to the event page.

**Error Handling:**
- Duplicate e-mail on sign-up (including a race between two sign-ups): the account is not created and the form shows "Este e-mail já está cadastrado".
- Wrong credentials: "E-mail ou senha inválidos", without revealing whether the e-mail exists.
- Too many attempts: "Muitas tentativas. Tente novamente em 15 minutos."
- Expired session during navigation: the user is redirected to sign-in with "Sua sessão expirou. Entre novamente." and returned to the original page afterwards.
- Database unavailable on sign-up or sign-in: "Não foi possível concluir agora. Tente novamente em instantes." and no partial account is created.

### F03. Organizer Area and Access Control

**Consumes:**
- F01: seeded organizer accounts (organizer ID, name, e-mail)

**Provides:**
- Organizer ownership scope: organizer ID and name of the signed-in organizer, and the "Meus eventos" list in which events are shown (used by F04)

**Capabilities:**
- The organizer area lives under `/organizador/*`. Only sessions with the organizer role can access it (R13).
- "Meus eventos" (`/organizador/eventos`) lists only the signed-in organizer's events, ordered by start date ascending, with name, start date-time, status label (Rascunho, Publicado, Cancelado), capacity and available seats, up to 50 per page.
- Ownership check on every organizer route and action (view, edit, publish, cancel, check-in, dashboard): an event owned by another organizer is treated exactly like a non-existent event — HTTP 404 with the "Evento não encontrado" page — so its existence is not revealed (R13).
- Visitors accessing any organizer route are redirected to sign-in; participants receive HTTP 403 with the page "Acesso restrito a organizadores".
- Organizers do not have "Meus ingressos" and cannot buy in the showcase (they are not participants).

**Experience:**
- After sign-in, the organizer sees "Meus eventos" with a "Novo evento" button at the top. Each row links to the event's management page.
- Empty state: "Você ainda não criou eventos." with the "Novo evento" button.
- An organizer who pastes another organizer's management URL sees "Evento não encontrado" and a link back to "Meus eventos"; no data of that event is rendered.

**Error Handling:**
- Organizer accessing another organizer's event (any route or form submission, including crafted POSTs): 404 "Evento não encontrado", no change applied.
- Participant accessing `/organizador/*`: 403 "Acesso restrito a organizadores".
- Visitor accessing `/organizador/*`: redirect to `/entrar` with "Entre como organizador para continuar".
- Session expired while submitting an organizer form: redirect to sign-in; after sign-in the organizer returns to the management page and the form must be resubmitted (no action is applied without a valid session).

### F04. Event Management

**Consumes:**
- F03: organizer ID and name (set as event owner), "Meus eventos" list where new events appear

**Provides:**
- Event records: event ID, owner organizer ID, name, start date-time, venue, capacity, current price, status (draft, published, cancelled) (used by F05, F07, F08, F09)
- Event management page: event ID, page address `/organizador/eventos/{eventId}`, event status, and the page sections where check-in, cancellation and dashboard are placed (used by F10, F11, F12)

**Capabilities:**
- Event fields (R01): name (3–120 characters), start date and time (must be in the future at the moment of create and of every edit), venue (3–200 characters), capacity (integer, minimum 1, maximum 100,000), price in reais (greater than zero, maximum R$ 100.000,00, two decimal places, stored in cents).
- Every event is created as a draft (R02). Status transitions: draft → published (F04), published → cancelled (F11). There is no unpublish, no draft deletion and no transition out of cancelled.
- Publishing requires all fields to be valid at that moment, including a start date in the future.
- Draft and published events can be edited; cancelled events cannot be edited or republished (R11). Editing a published event keeps it published.
- Capacity can be increased at any time; reducing it below the current occupied seats is refused by the capacity guard provided by F05 (R03). Until F05 exists there are no tickets and the guard is trivially satisfied.
- A price change becomes the current price immediately and applies only to purchases created after it (R03); tickets already created keep their recorded price (F05).
- Each event has its own management page at `/organizador/eventos/{eventId}` (R04) showing event details, status, and the actions allowed for the status: "Editar" and "Publicar" (draft), "Editar" and "Cancelar evento" (published), none (cancelled). Check-in (F10) and dashboard (F12) sections are placed on this page.

**Experience:**
- "Novo evento" form fields in order: Nome, Data e hora de início (date-time picker plus typed `dd/mm/aaaa HH:mm`), Local, Lotação, Preço (R$). Button "Salvar rascunho". On success the organizer is taken to the new management page with "Evento criado como rascunho".
- Validation messages on submit, below each field: "Informe o nome do evento (3 a 120 caracteres)", "A data de início precisa estar no futuro", "Informe o local (3 a 200 caracteres)", "A lotação deve ser um número inteiro maior ou igual a 1", "O preço deve ser maior que zero", "A lotação não pode ser menor que as vagas ocupadas (X)".
- Edit form is the same form prefilled, with button "Salvar alterações" and success message "Alterações salvas". When the event is published, a note under the price field reads "O novo preço vale apenas para as próximas compras".
- "Publicar" asks for confirmation ("Publicar este evento? Ele aparecerá na vitrine e na API de parceiros.") and on success shows "Evento publicado" with status label "Publicado".

**Error Handling:**
- Start date in the past on create, edit or publish: nothing is saved/published; "A data de início precisa estar no futuro".
- Capacity below occupied seats (e.g., capacity 10 → 3 with 5 occupied): edit refused, other changes in the same submission are not saved, message shows the current occupied count.
- Edit or publish attempt on a cancelled event (including a stale form opened before cancellation): refused with "Evento cancelado não pode ser alterado".
- Concurrent edits by two browser tabs: the last save wins only if its form version matches; otherwise "Este evento foi alterado em outra janela. Recarregue a página." and nothing is saved.
- Database failure on save: "Não foi possível salvar. Tente novamente." and the event stays as it was.

### F05. Seat Allocation and Ticket Issuance

**Consumes:**
- F04: event ID, capacity, current price, status

**Provides:**
- Purchase operation: input event ID, buyer (participant ID for showcase or buyer e-mail for partner API), card number; output ticket ID, code, status `pending`, or a refusal reason (`invalid_request`, `event_not_available`, `sold_out`) (used by F07, F09)
- Seat availability per event: occupied seats, available seats (used by F07, F09, F12)
- Ticket records: ticket ID, code, event ID, status, checked-in flag, price paid, sales channel, participant ID, buyer e-mail, card last four digits, created-at, and the operation to mark a ticket as checked in (used by F06, F08, F09, F10, F11, F12)

**Capabilities:**
- Occupied seats = pending + confirmed tickets; available seats = capacity − occupied; for a cancelled event, available seats = 0 (R05).
- A purchase is always exactly one ticket (R06). Validation order: (1) request validity — card number of exactly 16 digits, and for partner purchases a valid buyer e-mail; (2) event exists, is published and not cancelled; (3) seat available. A failing step creates nothing.
- Seat reservation and ticket creation happen in a single database transaction that locks the event row (or performs an atomic conditional increment of an occupied-seats counter guarded by `occupied < capacity`), so occupied seats never exceed capacity even with simultaneous purchases from both channels (R07).
- The ticket is created with status `pending`, the current event price in cents, the channel (`storefront` or `partner`), the last four digits of the card (the full card number is never stored) and a unique code; the purchase is answered without waiting for the gateway (R06).
- Ticket code (R09): 8 characters from the uppercase alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no ambiguous 0/O/1/I), random, unique across all events (enforced by a unique index; regenerated on collision, up to 5 attempts).
- Capacity guard for F04 edits: rejects a new capacity lower than occupied seats, evaluated inside the same lock used by purchases so that a concurrent purchase cannot slip in between check and save (R03).
- Declined, cancelled and refunded tickets do not occupy seats.
- Proof of R07: an automated concurrency test fires 50 simultaneous purchases (25 storefront, 25 partner) against capacity 5 and asserts exactly 5 tickets created, 45 sold-out refusals, and occupied ≤ capacity at every observation; the test runs in the standard test suite and is documented in the README.

**Experience:**
- This is a system capability; its visible effects are the immediate pending answer with a code (F07, F09), the `Ingressos esgotados` / `sold_out` refusals and the counts on the showcase, partner API and dashboard.

**Error Handling:**
- Two purchases compete for the last seat: exactly one succeeds; the other receives `sold_out` (API) or `Ingressos esgotados` (showcase).
- Transaction failure or deadlock during reservation: the transaction is rolled back, retried once automatically, and if it fails again the buyer receives "Não foi possível concluir a compra. Tente novamente." (showcase) or HTTP 503 `{"error":"temporarily_unavailable"}` (API); no ticket and no seat are left behind.
- Event cancelled between page load and purchase: refused as `event_not_available` / "Este evento não está mais à venda".
- Code collision after 5 attempts: transaction rolled back, same message as transaction failure.

### F06. Simulated Payment Gateway

**Consumes:**
- F05: ticket ID, card last four digits, status (pending tickets)

**Capabilities:**
- In the default mode (the one used for evaluation) the gateway is simulated in-process by a background worker; the gateway interface allows a real gateway to replace it later without changing F05.
- Every new pending ticket is submitted to the gateway right after its creation; answers by card ending:
  - `0001`: approved after a random delay of 2–5 seconds
  - `0002`: declined after 2–5 seconds
  - `0003`: approved after 30–40 seconds
  - `0004`: declined after 30–40 seconds
  - any other ending: declined after 2–5 seconds
- On approval the ticket becomes `confirmed`; on decline it becomes `declined` and its seat is released (R08).
- The answer is applied with a conditional update "only if status is still pending"; a ticket that is cancelled or refunded (F11), or already settled, is never changed (R11).
- No timeout is imposed on gateway answers; on process restart, every ticket still pending is resubmitted to the gateway so that no ticket stays pending forever.
- Each gateway answer is applied at most once per ticket (idempotent by ticket ID).

**Experience:**
- No direct UI. Participants and partners observe the result by reloading "Meus ingressos" or calling `GET /api/partner/tickets/{ticketId}`; organizers see it in the dashboard counts.

**Error Handling:**
- Gateway answer arrives after event cancellation: discarded, ticket keeps `cancelled`; the discard is logged with ticket ID.
- Worker crashes or the process restarts with tickets in flight: on startup, pending tickets are resubmitted; final status is reached within the gateway delay window after restart.
- Duplicate answer for the same ticket: the second is ignored by the conditional update.
- Database failure when applying an answer: retried up to 3 times with 1, 2 and 4 seconds backoff; if all fail, the ticket stays pending and is resubmitted on the next worker cycle (every 60 seconds).

### F07. Event Showcase and Storefront Purchase

**Consumes:**
- F02: participant ID and name of the signed-in participant
- F04: event ID, name, start date-time, venue, current price, status
- F05: available seats per event; purchase operation (ticket ID, code, status or refusal reason)

**Capabilities:**
- Showcase (`/`) lists only published, non-cancelled events (R02), ordered by start date-time ascending, 20 per page, each with name, start date-time, venue, price and available seats. No time-based filter is applied.
- Event page (`/eventos/{eventId}`) shows the same data; drafts, cancelled and non-existent events return "Evento não encontrado" (404).
- Purchase requires a participant session. Purchase form: one field, "Número do cartão" (16 digits; spaces are accepted and removed before validation), button "Comprar ingresso". One ticket per purchase; a participant may buy several tickets by repeating the purchase.
- When available seats are 0, the purchase form is replaced by the text `Ingressos esgotados` (R07).
- The page answers immediately after F05 creates the pending ticket (R06).

**Experience:**
- Visitor or participant opens the showcase, picks an event and sees details and "X vagas disponíveis".
- Visitor clicks "Comprar" → sign-in with return to the event (F02).
- Participant types the card number and submits; on success, a confirmation page shows "Compra recebida! Seu ingresso está pendente até a confirmação do pagamento.", the ticket code in large monospace type, and a link "Ver meus ingressos".
- Empty showcase: "Nenhum evento à venda no momento."
- Status updates are seen by reloading (no real-time updates).

**Error Handling:**
- Card number not exactly 16 digits: "O número do cartão deve ter 16 dígitos"; no ticket is created.
- Last seat taken during the attempt: the page shows `Ingressos esgotados` and no ticket is created.
- Event cancelled or unpublished between page load and submit: "Este evento não está mais à venda".
- Session expired on submit: redirect to sign-in and back to the event; the purchase is not created until resubmitted.
- Double submit (double click): the button is disabled after the first click; a second request with the same form token within 10 seconds is ignored, so only one ticket is created.

### F08. My Tickets

**Consumes:**
- F02: participant ID
- F04: event name, start date-time
- F05: ticket ID, code, event ID, status, participant ID, created-at

**Capabilities:**
- "Meus ingressos" (`/meus-ingressos`) lists only tickets whose participant ID is the signed-in participant (partner API tickets never appear here), newest first, 50 per page.
- Each row: event name, event start date-time, status label (pendente, confirmado, recusado, cancelado, estornado) and code (R09).
- Status labels are shown as text (not color only).

**Experience:**
- Participant opens "Meus ingressos" from the header and sees the list; a hint at the top reads "Recarregue a página para ver o status mais recente."
- Empty state: "Você ainda não comprou ingressos." with a link to the showcase.

### F09. Partner API

**Consumes:**
- F04: event ID, name, start date-time, current price, status
- F05: available seats per event; purchase operation (ticket ID, code, status or refusal reason); ticket ID, code, event ID, status, checked-in flag

**Capabilities:**
- All routes require `X-Api-Key` with the seeded key; missing or invalid key → `401` `{"error":"unauthorized"}` (checked first).
- `GET /api/partner/events` → `200` with an array of published, non-cancelled events: `id`, `name`, `startsAt` (ISO 8601 with offset), `priceCents` (current price, integer), `availableSeats` (R05). Empty array when none.
- `POST /api/partner/events/{eventId}/purchases` with JSON `{ "buyerEmail", "cardNumber" }` → `202` `{ "ticketId", "code", "status": "pending" }`. Error order after the key: invalid body (missing field, malformed e-mail, card not exactly 16 digits, non-JSON body) → `422` `{"error":"invalid_request"}`; event non-existent, draft or cancelled → `404` `{"error":"event_not_available"}`; no seat → `409` `{"error":"sold_out"}`.
- `GET /api/partner/tickets/{ticketId}` → `200` `{ "ticketId", "code", "eventId", "status", "checkedIn" }` for tickets of any channel; unknown → `404` `{"error":"ticket_not_found"}`.
- Status values are always one of `pending`, `confirmed`, `declined`, `cancelled`, `refunded`; `checkedIn` is a boolean independent of status.
- Partner tickets are not linked to participant accounts but count for capacity, dashboard, check-in and cancellation exactly like showcase tickets.
- Responses are `application/json; charset=utf-8`; IDs are strings.

**Experience:**
- A partner calls the routes with `curl` as shown in the README; every response is a single JSON document with the shapes above and no extra wrapping.

**Error Handling:**
- Missing/invalid key on any route: `401` `{"error":"unauthorized"}`, even if the body is also invalid.
- Invalid body and non-existent event in the same request: `422` `invalid_request` (body is checked before the event).
- Draft or cancelled event and no seats: `404` `event_not_available` (availability is checked before seats).
- Last seat raced by a concurrent purchase: `409` `sold_out`; no ticket created.
- Internal failure after retry: `503` `{"error":"temporarily_unavailable"}` with no ticket created.

### F10. Check-in

**Consumes:**
- F04: event management page, event ID, event status
- F05: ticket code, event ID, status, checked-in flag, and the operation to mark a ticket as checked in

**Capabilities:**
- The check-in section on the management page has one field, "Código do ingresso", and a button "Validar". The input is trimmed and uppercased before lookup.
- The first true condition defines the message (R10):
  1. Code does not exist or belongs to another event: `Ingresso inválido para este evento`
  2. Event is cancelled: `Evento cancelado`
  3. Ticket is not confirmed: `Ingresso não confirmado`
  4. Ticket already checked in: `Ingresso já utilizado`
  5. Otherwise: `Entrada liberada`, and the ticket is marked as checked in
- For cancelled events, the check-in field is replaced by the text `Evento cancelado`.
- Marking as checked in is a conditional update (only if not yet checked in), so two simultaneous validations of the same code produce exactly one `Entrada liberada` and one `Ingresso já utilizado`.
- Check-in does not change ticket status; `checkedIn` becomes `true`.

**Experience:**
- Organizer types or pastes the code and presses Enter or "Validar"; the message appears below the field (green check icon plus text for `Entrada liberada`, red icon plus text for refusals), the field is cleared and refocused for the next guest.
- The last 10 validations of the current page session are listed under the field with time, code and message.

**Error Handling:**
- Same code validated twice at once: exactly one success, the other `Ingresso já utilizado`.
- Event cancelled while the page is open: the next validation returns per the R10 order (`Ingresso inválido para este evento` for unknown codes, otherwise `Evento cancelado`).
- Empty field: "Informe o código do ingresso"; nothing is looked up.
- Database failure: "Não foi possível validar agora. Tente novamente." and the ticket is not marked.

### F11. Event Cancellation

**Consumes:**
- F04: event management page, event ID, event status
- F05: ticket ID, event ID, status of every ticket of the event

**Capabilities:**
- Only published events can be cancelled; the action is irreversible (R11).
- On cancellation, the event status becomes cancelled immediately: it leaves the showcase and the partner API listing, purchases are refused (`event_not_available`), available seats become 0, and edit/publish are blocked.
- In the same operation (and at most within 10 seconds), every confirmed ticket becomes `refunded` and every pending ticket becomes `cancelled`. Declined tickets stay declined. Checked-in flags are kept.
- Gateway answers arriving after the cancellation do not change any ticket (enforced by F06's pending-only update).
- Refunds are status changes only in this version; no real money movement (real gateway out of scope).

**Experience:**
- "Cancelar evento" on the management page opens a confirmation dialog: "Cancelar este evento é irreversível. Ingressos confirmados serão estornados e pendentes serão cancelados. Deseja continuar?" with buttons "Voltar" and "Cancelar evento".
- After confirming, the page reloads with status "Cancelado", the message "Evento cancelado", no edit/publish/cancel actions, and the dashboard showing refunded counts.

**Error Handling:**
- Cancel attempt on a draft or already-cancelled event: refused with "Apenas eventos publicados podem ser cancelados"; nothing changes.
- Purchase in flight during cancellation: serialized by the event lock; either the purchase finishes first and its pending ticket is then cancelled, or it is refused as not available.
- Failure while updating tickets: the whole cancellation is rolled back (event stays published, tickets unchanged) and "Não foi possível cancelar o evento. Tente novamente." is shown.
- Two cancel submissions at once: one succeeds, the other receives "Apenas eventos publicados podem ser cancelados".

### F12. Event Dashboard

**Consumes:**
- F04: event management page, event ID
- F05: ticket status, checked-in flag, price paid of every ticket of the event; available seats

**Capabilities:**
- Dashboard section on the management page with six figures counting both channels (R12):
  - **Confirmados:** confirmed tickets, including checked-in ones
  - **Pendentes:** pending tickets
  - **Check-ins:** confirmed tickets with checked-in = true
  - **Vagas disponíveis:** per R05 (0 for cancelled events)
  - **Receita:** sum of price paid of confirmed tickets, in `R$`
  - **Estornados:** refunded tickets
- Figures are computed on each page load from ticket records (not cached counters), so they always match the ticket data.

**Experience:**
- Six labelled tiles at the top of the management page; values update on reload. A draft event shows all figures with zero tickets and available seats equal to capacity.

## 7. Out of Scope

**Environments and operations**
- Deploy, hosting and any environment other than local.
- Monitoring, backups and horizontal scaling.

**Payments and communication**
- Real payment gateway integration and real money movement for refunds.
- E-mail, SMS, push notifications and receipts.
- Storing full card numbers or any other card data beyond the last four digits.

**Accounts**
- Organizer sign-up, organizer management and password reset through the product.
- Participant password recovery, profile editing and account deletion.
- Partner management UI or multiple partner keys (a single seeded key).

**Tickets and purchase**
- More than one ticket per purchase, seat maps, ticket categories or discounts.
- Cancellation, refund request or transfer of tickets by the participant.
- Automatic closing of sales when the event start time passes.
- Unpublishing an event, deleting drafts, or undoing a cancellation.

**Experience**
- Mobile apps and visual design quality (no criterion evaluates design).
- Real-time updates; reloading the page shows the new status.
- Time-zone handling beyond a single display zone (`America/Sao_Paulo`).

## 8. Dependency Graph

### Part 1: Dependency Table

| # | Feature | Priority | Dependencies |
|---|---------|----------|--------------|
| F01 | Project Foundation and Seed Data | 1 | None |
| F02 | Participant Accounts | 1 | F01 |
| F03 | Organizer Area and Access Control | 1 | F01 |
| F04 | Event Management | 1 | F03 |
| F05 | Seat Allocation and Ticket Issuance | 1 | F04 |
| F06 | Simulated Payment Gateway | 1 | F05 |
| F07 | Event Showcase and Storefront Purchase | 1 | F02, F04, F05 |
| F08 | My Tickets | 1 | F02, F04, F05 |
| F09 | Partner API | 1 | F01, F04, F05 |
| F10 | Check-in | 1 | F04, F05, F06 |
| F11 | Event Cancellation | 1 | F04, F05, F06 |
| F12 | Event Dashboard | 2 | F04, F05 |

### Part 2: Foundation Features
These features set up shared project infrastructure. In a greenfield project they must be implemented sequentially before or alongside any feature that depends on them:
- **F01 Project Foundation and Seed Data** — scaffolds the application, background worker and database, the session authentication with roles, the partner API key middleware, base layout and header, money/date formatting, and the idempotent seed

### Part 3: Execution Waves
Features within the same wave can be built in parallel. A wave starts only after every feature in earlier waves is complete.

**Note:** Foundation features (see "Foundation Features" above) cannot run in parallel in a greenfield project even if they appear together in a wave — they share scaffolding files and must be implemented sequentially until the base is in place.

- **Wave 1**: F01
- **Wave 2**: F02, F03
- **Wave 3**: F04
- **Wave 4**: F05
- **Wave 5**: F06, F07, F08, F09, F12
- **Wave 6**: F10, F11

### Part 4: Priority levels
- **1** = Essential — product does not work without it
- **2** = Important — significant value addition
- **3** = Desirable — incremental improvement

### Part 5: Diagram

```mermaid
graph TD
  F01[Foundation] --> F02[Participants]
  F01 --> F03[Organizer Area]
  F03 --> F04[Events]
  F04 --> F05[Seat Ledger]
  F05 --> F06[Gateway]
  F02 --> F07[Showcase]
  F04 --> F07
  F05 --> F07
  F02 --> F08[My Tickets]
  F04 --> F08
  F05 --> F08
  F01 --> F09[Partner API]
  F04 --> F09
  F05 --> F09
  F04 --> F10[Check-in]
  F05 --> F10
  F06 --> F10
  F04 --> F11[Cancellation]
  F05 --> F11
  F06 --> F11
  F04 --> F12[Dashboard]
  F05 --> F12
```

## 9. Acceptance Criteria

### F01. Project Foundation and Seed Data
- [ ] From a clean clone, the single documented command starts the product and the showcase answers at the printed URL.
- [ ] Both seeded organizer accounts can sign in with the credentials in the README.
- [ ] Restarting the product twice leaves exactly 2 organizer accounts and 1 partner key (seed is idempotent).
- [ ] Any `/api/partner/*` request without `X-Api-Key`, or with a wrong key, returns `401` `{"error":"unauthorized"}`.
- [ ] The README contains the start command, seed credentials, partner key, `curl` examples for the 3 partner routes and the card-ending table.

### F02. Participant Accounts
- [ ] Sign-up with valid name, e-mail and 8+ character password creates a participant and signs them in.
- [ ] Sign-up with an e-mail already used (any letter case, including an organizer's e-mail) is refused with "Este e-mail já está cadastrado".
- [ ] Sign-up with mismatched passwords or a 7-character password is refused with the corresponding message and no account is created.
- [ ] Sign-in with a wrong password shows "E-mail ou senha inválidos"; the 6th failed attempt within 15 minutes shows "Muitas tentativas. Tente novamente em 15 minutos."
- [ ] Sign-out ends the session: "Meus ingressos" then redirects to sign-in.
- [ ] A visitor who clicks "Comprar" and signs in returns to the same event page.

### F03. Organizer Area and Access Control
- [ ] "Meus eventos" of organizer 1 lists only organizer 1's events.
- [ ] Organizer 2 opening organizer 1's management URL gets 404 "Evento não encontrado" with no event data rendered.
- [ ] Organizer 2 submitting edit, publish, cancel or check-in requests for organizer 1's event gets 404 and the event and its tickets remain unchanged.
- [ ] A participant opening any `/organizador/*` URL gets 403 "Acesso restrito a organizadores"; a visitor is redirected to sign-in.

### F04. Event Management
- [ ] Creating an event with valid fields creates it as a draft (status label "Rascunho") with its own management page at `/organizador/eventos/{eventId}`.
- [ ] Creating or editing with a start date in the past, capacity 0, a non-integer capacity or price 0 is refused with the corresponding message and nothing is saved.
- [ ] A draft event does not appear in the showcase nor in `GET /api/partner/events`; after "Publicar" it appears in both.
- [ ] Editing a published event with 5 occupied seats to capacity 4 is refused with "A lotação não pode ser menor que as vagas ocupadas (5)"; capacity 5 is accepted.
- [ ] After changing the price from R$ 100,00 to R$ 150,00, a new purchase records 15000 cents and earlier tickets keep 10000 cents.
- [ ] A cancelled event shows no edit/publish actions, and a direct edit or publish request is refused with "Evento cancelado não pode ser alterado".

### F05. Seat Allocation and Ticket Issuance
- [ ] A purchase on an event with available seats creates exactly one `pending` ticket with a unique 8-character code and answers before any gateway answer.
- [ ] Available seats decrease by 1 at purchase creation and increase by 1 when that ticket is declined.
- [ ] With capacity 5, 50 simultaneous purchases (25 storefront, 25 partner) produce exactly 5 tickets and 45 sold-out refusals, in 20 out of 20 runs.
- [ ] A card number with 15 or 17 digits creates no ticket and does not change occupied seats.
- [ ] No stored ticket contains the full card number; only the last four digits are recorded.
- [ ] 10,000 generated codes contain no duplicates and use only the allowed alphabet.

### F06. Simulated Payment Gateway
- [ ] A ticket bought with card ending `0001` is `confirmed` between 2 and 5 seconds after purchase (allowing 1 s tolerance).
- [ ] A ticket bought with ending `0002` or `9999` is `declined` within 2–5 seconds and its seat is released.
- [ ] A ticket bought with ending `0003` is still `pending` 25 seconds after purchase and `confirmed` by 41 seconds; ending `0004` becomes `declined` in the same window.
- [ ] A pending ticket (ending `0003`) of an event cancelled 5 seconds after purchase remains `cancelled` after 45 seconds.
- [ ] Tickets pending when the process is restarted reach their final status after restart.

### F07. Event Showcase and Storefront Purchase
- [ ] A visitor sees all published, non-cancelled events with name, date, venue, price and available seats, and does not see drafts or cancelled events.
- [ ] A signed-in participant buying with card `4000000000000001` immediately sees the confirmation page with a pending ticket code.
- [ ] When available seats reach 0, the event page shows `Ingressos esgotados` in place of the purchase form.
- [ ] When the last seat is taken between page load and submit, the attempt is answered with `Ingressos esgotados` and no ticket is created.
- [ ] A card number with letters or fewer than 16 digits shows "O número do cartão deve ter 16 dígitos" and creates no ticket.
- [ ] A double click on "Comprar ingresso" creates only one ticket.

### F08. My Tickets
- [ ] After a purchase, "Meus ingressos" shows the event name, event date, status label "pendente" and the code of the new ticket.
- [ ] After the gateway approves, reloading shows "confirmado"; after an event cancellation, reloading shows "estornado" or "cancelado" as applicable.
- [ ] Participant B does not see participant A's tickets, and tickets bought through the partner API never appear for any participant.
- [ ] A participant without tickets sees "Você ainda não comprou ingressos."

### F09. Partner API
- [ ] `GET /api/partner/events` returns `200` with only published, non-cancelled events, each with `id`, `name`, `startsAt`, `priceCents` and `availableSeats` matching R05.
- [ ] A valid purchase returns `202` `{ "ticketId", "code", "status": "pending" }`.
- [ ] A purchase with a missing field, malformed e-mail or non-16-digit card returns `422` `{"error":"invalid_request"}`, even for a non-existent event.
- [ ] A purchase for a non-existent, draft or cancelled event returns `404` `{"error":"event_not_available"}`, even when the event has no seats.
- [ ] A purchase on a sold-out event returns `409` `{"error":"sold_out"}`.
- [ ] `GET /api/partner/tickets/{ticketId}` returns the ticket for both partner and showcase tickets, with `checkedIn` reflecting check-in; an unknown ID returns `404` `{"error":"ticket_not_found"}`.
- [ ] Every route without a valid key returns `401` `{"error":"unauthorized"}` before any other check.

### F10. Check-in
- [ ] An unknown code, or a code from another event, returns `Ingresso inválido para este evento`.
- [ ] On a cancelled event, if the field is shown, a valid code of that event returns `Evento cancelado`; otherwise the page shows `Evento cancelado` in place of the field.
- [ ] A `pending` or `declined` ticket returns `Ingresso não confirmado`.
- [ ] A confirmed ticket returns `Entrada liberada` the first time and `Ingresso já utilizado` the second time.
- [ ] A code typed in lowercase with surrounding spaces is validated as the same code.
- [ ] Two simultaneous validations of the same confirmed code yield exactly one `Entrada liberada`.

### F11. Event Cancellation
- [ ] Cancelling a published event requires the confirmation dialog; choosing "Voltar" changes nothing.
- [ ] With 20 confirmed and 10 pending tickets, within 10 seconds of cancelling all 20 are `refunded` and all 10 are `cancelled`; declined tickets stay `declined`.
- [ ] After cancellation the event is absent from the showcase and from `GET /api/partner/events`, purchases return `event_not_available`, and available seats are 0.
- [ ] A cancelled event cannot be edited, republished or cancelled again.
- [ ] A cancel request on a draft event is refused with "Apenas eventos publicados podem ser cancelados".

### F12. Event Dashboard
- [ ] With 3 confirmed (1 checked in), 2 pending and 1 declined ticket on capacity 10, the dashboard shows Confirmados 3, Pendentes 2, Check-ins 1, Vagas disponíveis 5, Estornados 0.
- [ ] Receita equals the sum of the price paid by each confirmed ticket, including tickets bought before a price change at the old price.
- [ ] Sales from the partner API and from the showcase are both counted.
- [ ] After cancellation, Estornados equals the former confirmed count, Confirmados and Pendentes are 0, and Vagas disponíveis is 0.

### Cross-Feature Integration
- [ ] Each seeded organizer account from F01 can sign in to the organizer area (F03), which shows that organizer's name and scopes "Meus eventos" to that organizer's ID.
- [ ] The signed-in organizer's ID (F03) is recorded as owner of each event created in F04, and the event appears in that organizer's "Meus eventos" list only.
- [ ] A capacity, price or status change made in F04 is the one used by the next purchase in F05 (capacity limit, recorded price, availability).
- [ ] Every ticket created as pending by F05 is picked up by the gateway in F06 using its card last four digits, and its final status is written back to the ticket record.
- [ ] The participant ID of the signed-in participant (F02) is recorded on storefront tickets created through F07, and the showcase (F07) shows the event data from F04 and the available seats from F05.
- [ ] "Meus ingressos" (F08) lists tickets from F05 filtered by the participant ID from F02, with event name and start date from F04.
- [ ] The partner API (F09) lists events from F04 with available seats from F05, creates tickets through the same F05 purchase operation as the showcase, and returns ticket status and checked-in flag from F05 records.
- [ ] The check-in section (F10) appears on the F04 management page, reads event status from F04 and ticket code, event, status and checked-in flag from F05, and its marking is visible as `checkedIn: true` in the partner API.
- [ ] Cancellation (F11), triggered from the F04 management page, changes the F04 event status and the status of every F05 ticket of that event.
- [ ] The dashboard (F12) on the F04 management page counts F05 ticket statuses, checked-in flags, price paid and available seats for both channels.
