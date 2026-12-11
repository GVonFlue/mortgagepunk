/**
 * Texting consent on the lead forms.
 *
 * GoHighLevel answers a new lead within seconds. It may TEXT only people who
 * said yes to texts (TCPA); everyone else gets the reply by email. The box is
 * never ticked for them, and saying no never stops the form from sending.
 *
 * The server stores this exact wording with the lead, not whatever the browser
 * says it showed, so what is on record is what the page showed. Change the
 * wording only with the compliance contact's OK, and bump the version.
 */
export const SMS_CONSENT_VERSION = "2026-12-11";
export const SMS_CONSENT_TEXT =
  "Yes, Mortgage Punk can text me about my request at the mobile number above. " +
  "Message and data rates may apply. Message frequency varies. Reply STOP to opt out, HELP for help. " +
  "Agreeing is not a condition of any purchase or loan.";

/** Only a real boolean true counts. "true", "yes", 1 and a missing field are all no. */
export function consentFrom(body: Record<string, unknown>): boolean {
  return body.sms_consent === true;
}
