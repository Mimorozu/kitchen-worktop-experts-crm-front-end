// Sends emails through Resend (HTTPS API). Settings come from environment variables, never from code:
//   RESEND_API_KEY  the Resend API key (server only)
//   MAIL_FROM       sender address; defaults to info@kitchenworktopexperts.co.uk (domain must be verified in Resend)
//   MAIL_REPLY_TO   where replies go; defaults to info@kitchenworktopexperts.co.uk (the Zoho inbox)
// With no key set, emails print to the console instead, so local work never sends anything.

const DEFAULT_ADDRESS = 'info@kitchenworktopexperts.co.uk'

export async function sendMail({ to, subject, text }) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    console.log(`[mail] (console only, no RESEND_API_KEY set) to=${to} subject="${subject}"\n${text}\n`)
    return
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || DEFAULT_ADDRESS,
      to: [to],
      reply_to: process.env.MAIL_REPLY_TO || DEFAULT_ADDRESS,
      subject,
      text
    })
  })
  if (!response.ok) {
    throw new Error(`Resend rejected the email: ${response.status} ${await response.text()}`)
  }
}
