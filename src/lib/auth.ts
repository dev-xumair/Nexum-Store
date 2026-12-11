import { betterAuth } from "better-auth";

export function createAuth() {
  return betterAuth({
    emailAndPassword: {
      enabled: true,
    },
    advanced: {
      defaultTrust: false,
    },
  });
}
