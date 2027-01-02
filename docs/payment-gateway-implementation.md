# Razorpay payment implementation

## Purpose and current scope

MediBook uses Razorpay Checkout to collect a consultation fee before confirming
an appointment. The browser starts the checkout experience, but the API creates
the Razorpay order and decides whether the appointment is paid. A browser-side
success callback is not treated as proof of payment.

The current data model supports one active checkout/order and one recorded
payment/refund outcome per appointment. It is a deliberately small first
implementation, not a complete financial ledger.

## End-to-end flow

1. An administrator configures a doctor's consultation fee. Fees are stored as
   integer paise: `75000` represents ₹750.00. The minimum accepted fee is
   ₹1.00.
2. A patient chooses a doctor, future date/time, and optionally a reason and
   report. The UI disables doctors that do not have a configured fee.
3. The frontend posts the appointment details and a client-generated UUID to
   `POST /payments/checkout`.
4. The API validates that the doctor and department are active, the fee exists,
   the appointment is in the future, and the patient account exists. It creates
   a `PENDING` appointment reservation that expires in five minutes.
5. The API creates a Razorpay order for the fee snapshot on that appointment.
   It checks the returned order ID, amount, currency, and status before
   returning checkout details to the browser.
6. Razorpay Checkout runs in the browser. The frontend receives the public
   Razorpay key ID; the key secret is never sent to the browser.
7. After checkout, the frontend posts the appointment ID and Razorpay order,
   payment, and signature values to `POST /payments/verify`.
8. The API checks the HMAC signature, fetches the payment from Razorpay, and
   checks that it is captured for the expected order, amount, and currency.
   Only then does the API transition the appointment to `PAID`.
9. If the reservation expired before capture, the API cancels the appointment
   and attempts a full refund instead of making it a paid appointment.
10. Once paid, the appointment is shown in patient, doctor, and admin
    appointment results. The booking page uploads an optional report after
    payment; if that upload fails, the UI reports it separately from the
    successful payment.

## Payment and appointment states

The database constraint permits these payment states:

| Payment state | Meaning |
| --- | --- |
| `PENDING` | Reservation and checkout are active; payment is not yet confirmed. |
| `PAID` | The API verified a captured payment for the expected order and amount. |
| `FAILED` | The API could not complete order creation and cancelled the reservation. |
| `EXPIRED` | The unpaid five-minute reservation expired. |
| `REFUND_PENDING` | A late captured payment is being refunded or refund processing is pending. |
| `REFUND_REQUIRED` | Automatic refund handling failed or a refund webhook reported failure; follow up is needed. |
| `REFUNDED` | Refund processing was reported complete. |

The API checks for expired reservations on startup and every 30 seconds. A
database update also occurs before checkout creation. Expiration marks the
appointment status as cancelled and the payment state as expired. The migration
changes the unique doctor/date/time index so cancelled or expired appointments
no longer reserve that slot.

The Razorpay browser `payment.failed` callback displays a retry message. It
does not itself mark the payment `FAILED`; the reservation remains pending
until it expires unless the backend receives a supported event. The webhook
currently handles `payment.captured`, `refund.processed`, and `refund.failed`.

## Database/entity design

The TypeORM entities are the application's schema mapping; the TypeORM migration
performs the actual database change.

### Doctor

`Doctor.consultationFeePaise` stores the current fee configured by an admin. It
is nullable so the directory can contain doctors who are not yet bookable.

### Appointment

Payment-related appointment columns are:

| Column | Why it is stored |
| --- | --- |
| `consultation_fee_paise` | Fee snapshot, so changing the doctor's current fee does not change an existing checkout. |
| `payment_status` | Current payment state used by appointment queries and booking flow. |
| `payment_currency` | Currency for the order and amount snapshot (`INR`). |
| `razorpay_order_id` | Associates the appointment with its Razorpay order. |
| `razorpay_payment_id` | Associates a captured payment with the appointment. |
| `razorpay_refund_id` | Associates the refund with the appointment. |
| `checkout_request_id` | Unique idempotency key for a repeated checkout request. |
| `payment_expires_at` | Expiry time for the temporary unpaid reservation. |

The migration adds a minimum-fee check, an allowed-payment-state check, and
unique constraints for checkout and Razorpay identifiers. Existing appointment
rows receive the default payment state `PAID` so they continue to appear in
appointment results. Their fee snapshot can remain null.

### Why these columns are on appointments

This is reasonable for the implemented one-appointment/one-active-order flow:

- The payment state determines whether this appointment is payable or visible
  as confirmed/paid.
- Updating the appointment and its current payment state does not require a
  second table write or join.
- Appointment queries can filter on payment state directly.
- The added nullable columns are a modest storage cost for the current scale.

The tradeoff is that this records the current payment outcome, not a complete
history. It does not model multiple order attempts, multiple/partial refunds,
or an append-only payment event ledger. If those become requirements, add a
payment-attempt table with a many-to-one relationship to appointments and, if
needed, a separate refund/event history. Do not maintain duplicate authoritative
payment states without a clear synchronization rule.

## API endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /payments/checkout` | Patient JWT | Reserve appointment and create Razorpay order. |
| `POST /payments/verify` | Patient JWT | Verify a checkout payment against the patient's appointment. |
| `GET /payments/appointments/:appointmentId/status` | Patient JWT, owner only | Read the patient's payment state. |
| `POST /payments/webhook` | Razorpay signature | Receive supported signed payment/refund events. |
| `GET /admin/doctors` | Admin JWT | List doctors and fee configuration. |
| `PATCH /admin/doctors/:doctorId/consultation-fee` | Admin JWT | Set fee in paise. |
| `GET /admin/payments/refund-attention` | Admin JWT | List refund follow-up items. |

An example checkout request body is:

```json
{
  "doctorId": 3,
  "appointmentDate": "2099-01-15",
  "appointmentTime": "14:30",
  "reason": "Consultation",
  "checkoutRequestId": "94fa52bb-94ef-44a4-aea5-eeb095f67d1b"
}
```

The checkout response contains `appointmentId`, `doctorName`, `amountPaise`,
`currency`, `keyId`, `orderId`, and `expiresAt`. The admin fee endpoint accepts
`{"consultationFeePaise": 75000}`.

## Local setup

Use Razorpay **test-mode** credentials only for local development. Configure
these variables in the API's local environment, alongside the database and
JWT settings already required by the project:

```env
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

Do not commit the API `.env` file, paste secrets into frontend variables, or
expose the key secret in browser code. Only the public key ID is returned to the
frontend.

There is a local port default mismatch to account for:

- The API defaults to port `3000` in `src/main.ts`.
- The frontend API client defaults to `http://localhost:3003`.
- Vite commonly serves the frontend at `http://localhost:5173`.

Either run the API on port 3003 or set the frontend's `VITE_API_URL` to port
3000. Set the API's `FRONTEND_URL` to the frontend's actual origin for CORS.
For example, with the API on port 3003:

```env
PORT=3003
FRONTEND_URL=http://localhost:5173
```

Apply pending migrations before starting the API:

```powershell
Set-Location 'D:\Teja_Projects\pb-sol-api'
npm run migration:run
npm run start:dev
```

In another PowerShell window, start the frontend and set its API URL:

```powershell
Set-Location 'D:\Teja_Projects\medibook-doctor-appointment-booking'
$env:VITE_API_URL = 'http://localhost:3003'
npm run dev
```

If the API remains on port 3000, use `http://localhost:3000` for
`VITE_API_URL` instead. PowerShell environment variables set this way apply to
that window and the processes started from it.

## Manual test plan

### 1. Configure a bookable doctor

1. Start the API and frontend and sign in as an administrator.
2. Open the admin dashboard's doctor-fee section.
3. Set and save a fee, for example ₹750.00.
4. Confirm the doctor is selectable on the patient booking page and that the
   amount displayed is ₹750.00.

### 2. Verify a successful test payment

1. Sign in as a patient.
2. Choose the configured doctor and a future date/time.
3. Continue to payment and confirm Razorpay Checkout opens with the expected
   amount and currency.
4. Complete payment using Razorpay's current test-mode instructions and test
   payment options.
5. Confirm the UI reaches the appointment confirmation and shows a payment
   success message.
6. Confirm the appointment is listed for the patient and visible to the admin.
7. Optionally call `GET /payments/appointments/:appointmentId/status` with that
   patient's bearer token and confirm the state is `PAID`.

### 3. Verify fee validation

Try to book a doctor with no configured fee. The UI should disable that doctor
and the API should reject a direct checkout request. Try setting a fee below
₹1.00 through the admin API; validation should reject it.

### 4. Verify slot conflict and retry

Create a checkout for a doctor/date/time, then try to reserve the same slot
again. The second reservation should fail while the first is active. Close
Razorpay Checkout and use the retry option while the reservation is still
active; it should reuse the existing order rather than creating a paid
appointment or charging again just because the modal was dismissed.

### 5. Verify expiry

Create a checkout and do not pay. Wait over five minutes for the reservation to
expire and the 30-second expiry check to run. Confirm the payment state becomes
`EXPIRED`, the appointment is cancelled, and the slot can be reserved again.
This is a manual timing test; do not use production data for it.

### 6. Verify webhook and refund handling

The API enables raw request-body capture and validates the Razorpay webhook
signature with `RAZORPAY_WEBHOOK_SECRET`. To test webhooks from Razorpay against
a local server, expose the local API through a development tunnel and configure
that reachable URL in Razorpay's test-mode webhook settings. Subscribe to the
supported capture and refund events.

For the late-payment refund path, allow the reservation to expire and then
exercise a captured payment/webhook using Razorpay's supported test procedures.
Confirm the API attempts a full refund and that a processed refund reaches
`REFUNDED`. A failed refund should become `REFUND_REQUIRED` and appear in the
admin refund follow-up list. The current admin UI displays follow-up items; it
does not provide a manual refund button.

Do not attempt to fabricate a successful verification response: the API checks
both the signature and Razorpay's payment record. Use Razorpay's test checkout
or a focused automated test with mocked provider responses.

## Current implementation limits and operational notes

- A payment test must use a configured fee, a valid patient account, an active
  doctor/department, and a future appointment time.
- A new payment order and payment ID are stored directly on the appointment;
  multiple payment attempts are not retained as history.
- A refund is automatically attempted for a captured payment that arrives after
  the reservation has expired. Other refund cases are not exposed as a manual
  admin action.
- The frontend's optional report upload occurs after payment. A report-upload
  failure does not undo a successful payment; the UI reports that separately.
- For payment verification or webhook outages, check API logs and Razorpay's
  test dashboard. A pending/expired state should not be treated as proof of
  payment.

## Validation performed

The implementation was validated with:

- API production build: passed.
- Frontend TypeScript type-check: passed.
- Frontend production build: passed.
- Focused frontend tests: 27 passed.
- Focused API appointment tests: 9 passed.

The full repository test runs were not completely green: they included
unrelated existing scaffold/test setup failures and a frontend API environment
test timeout. A real Razorpay sandbox payment and public webhook/refund run
have not yet been performed, so those remain manual acceptance tests.

## Relevant source files

API:

- `src/payment/payment.service.ts`
- `src/payment/payment.controller.ts`
- `src/payment/payment.module.ts`
- `src/appointment/entity/appointment.entity.ts`
- `src/doctor/entity/doctor.entity.ts`
- `src/migrations/1798660000000-add-doctor-fees-and-appointment-payments.ts`
- `src/admin/admin.controller.ts`
- `src/admin/admin.service.ts`
- `src/main.ts`

Frontend repository (`medibook-doctor-appointment-booking`):

- `src/HealthCare/Appointment.tsx`
- `src/HealthCare/dashboards/AdminDashboard.tsx`
- `src/api.ts`
- `src/types.ts`
