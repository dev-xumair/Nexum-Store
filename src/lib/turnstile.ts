export async function verifyTurnstile(token: string, secretKey: string): Promise<boolean> {
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `secret=${encodeURIComponent(secretKey)}&response=${encodeURIComponent(token)}`,
    });

    const json = (await response.json()) as { success: boolean; "error-codes"?: string[] };
    return json.success === true;
  } catch {
    return false;
  }
}