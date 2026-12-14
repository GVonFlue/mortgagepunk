import { redirect } from "next/navigation";

/**
 * /backstage-pass — the address that is easy to say out loud and print.
 *
 * It sends people to the event list. A temporary redirect, not a permanent
 * one: this address may get a page of its own later, and a browser that
 * cached a permanent redirect would never ask again.
 *
 * NOT TO BE CONFUSED WITH /backstage, which is the password-protected admin.
 */
export default function BackstagePass() {
  redirect("/events");
}
