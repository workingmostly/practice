import { PhoneBar, PhonePreview } from "@/components/profile/editor-with-preview"
import type { BankDetails } from "@/lib/banks"
import type { PaymentRequest, PayPractice } from "@/lib/pay"
import { PROFILE_HOST } from "@/lib/profile"
import { PayView } from "./pay-page"

/** Made-up details, for a coach who hasn't added theirs. */
const SAMPLE_BANK: BankDetails = { kind: "uk", account_name: "Your name", sort_code: "123456", account_number: "12345678", bank_id: null }

/** An example request, showing the ways to pay a coach has set up, or both before they've set up either. */
export function sampleRequest(p: PayPractice, currency: string, ways?: { card: boolean; bank: BankDetails | null }): PaymentRequest {
  const some = ways && (ways.card || ways.bank)
  return {
    ...p, currency, description: "Coaching, January", amount_pence: 15000, status: "open", due_on: null, interval: null,
    card: some ? ways.card : true, bank: some ? ways.bank : SAMPLE_BANK, reference: "WALSH-7K4P", transfer_sent: false,
  }
}

/** The payment page on a phone, as the client will see it. Nothing in it is sent or charged. */
export function PayPreview({ request, className }: { request: PaymentRequest; className?: string }) {
  return (
    <PhonePreview bar={<PhoneBar url={`${PROFILE_HOST}/pay`} />} className={className}>
      {/* Starts afresh when the ways to pay change, so the right one is showing. */}
      <PayView key={`${request.card}-${Boolean(request.bank)}`} request={request} />
    </PhonePreview>
  )
}
