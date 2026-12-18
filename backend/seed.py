"""Load realistic past support history into the James and Priya demo banks.

Run from the project root:  .\\.venv\\Scripts\\python.exe -m backend.seed
Maya already has live history and Arjun stays empty for the learning-curve demo.
"""
import asyncio

from backend.main import CUSTOMER_BY_ID, bank_id, ensure_bank, hindsight_client

# ponytail: each ticket has a fixed document_id so a rerun updates it instead of adding a copy.
HISTORY = {
    "cus_james": [
        ("2026-09-03", "Customer: Our team of 42 agents can't sign in through Okta SSO since this morning. Error: SAML response signature invalid.\nSupport response: The signing certificate in your Okta app was rotated on 1 September. Upload the new certificate under Settings > Security > SSO. Password login still works for admins in the meantime."),
        ("2026-09-04", "Customer: Uploaded the new Okta certificate and SSO works again. Please send important updates to me on Slack, I rarely check email.\nSupport response: Glad it's fixed. Noted: James prefers Slack for important updates."),
        ("2026-10-12", "Customer: Our CRM sync job is failing with HTTP 429 Too Many Requests every night at 2 AM.\nSupport response: Business plans allow 600 API requests per minute. Your sync sends about 1,100 requests in the first minute. Add exponential backoff or spread the batch over 3 minutes."),
        ("2026-10-15", "Customer: Added backoff with a 200 ms delay; the 429 errors stopped.\nSupport response: Confirmed, no rate-limit errors in the last two nightly runs."),
        ("2026-11-20", "Customer: We are hiring 15 more agents in January. What happens when we pass our seat limit of 50?\nSupport response: New invites are blocked at the seat limit. A human account manager must change the seat count; I have passed this request to the accounts team."),
    ],
    "cus_priya": [
        ("2026-08-22", "Customer: The CSV export of my tickets shows dates in US format and wrong times. I'm in India.\nSupport response: Exports use the workspace timezone. Set Settings > Workspace > Timezone to Asia/Kolkata (IST) and choose DD/MM/YYYY."),
        ("2026-08-23", "Customer: Timezone fixed, dates now look right. I run a small online saree shop and handle support alone, so short answers please.\nSupport response: Noted: Priya prefers short, step-by-step answers."),
        ("2026-10-02", "Customer: The Android app crashes when I open a ticket with a photo attachment. App version 3.8.1, Samsung Galaxy A34.\nSupport response: Version 3.8.1 has a known crash with large images. Update to 3.8.2 from the Play Store, which fixes it."),
        ("2026-10-03", "Customer: Updated to 3.8.2, photos open fine now.\nSupport response: Great, closing this issue."),
        ("2026-11-28", "Customer: Festive season orders are up. Can I set an auto-reply for messages after 9 PM?\nSupport response: Yes. Go to Settings > Automations > Business hours, set 10 AM to 9 PM IST, and write an after-hours message."),
    ],
}


async def main() -> None:
    client = hindsight_client()
    for customer_id, tickets in HISTORY.items():
        customer = CUSTOMER_BY_ID[customer_id]
        identifier = bank_id(customer_id)
        await ensure_bank(client, identifier, f"Support: {customer['name']}", f"Private support memories for customer {customer_id} only.")
        for i, (day, content) in enumerate(tickets, 1):
            await client.aretain(
                bank_id=identifier, content=content, timestamp=f"{day}T10:00:00Z",
                context="Support conversation", document_id=f"seed_{customer_id}_{i}",
                metadata={"customer_id": customer_id, "type": "conversation"}, retain_async=False,
            )
            print(f"{customer['name']}: saved ticket {i}/{len(tickets)} ({day})")
    await client.aclose()


if __name__ == "__main__":
    asyncio.run(main())
