import { z } from 'zod';

const DEV_WEB_ORIGIN = 'http://localhost:3000';

const fields = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(5005),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // the Next site's origin, which the API calls to refresh cached pages
  WEB_ORIGIN: z.url().optional(),
  // shared with the web app, sent with revalidation requests after admin
  // edits. At least 32 characters
  REVALIDATE_SECRET: z.string().min(32).optional(),
  // shared with the web app, which sends it with every contact form
  // submission. The API refuses submissions without it. At least 32
  // characters
  CONTACT_API_SECRET: z.string().min(32).optional(),
  // shared with the web app, sent with every admin request. Its own secret,
  // not the contact form's. At least 32 characters
  ADMIN_API_SECRET: z.string().min(32).optional(),
  // a fine-grained GitHub token for this repository with only Actions:
  // read and write, so the admin can start the Deploy workflow. Optional:
  // without it, publishing a project asks for a manual deploy
  GITHUB_DEPLOY_TOKEN: z.string().min(20).optional(),
  GITHUB_DEPLOY_REPO: z
    .string()
    .regex(/^[\w.-]+\/[\w.-]+$/, 'must be owner/repo')
    .default('qvyra/quivery-portfolio'),
  // where new contact messages are announced. Optional: without it messages
  // are still stored, just not announced. The error never echoes the value
  DISCORD_WEBHOOK_URL: z
    .string()
    .regex(
      /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/,
      'must be a Discord webhook URL',
    )
    .optional(),
});

export const envSchema = fields
  .refine((env) => env.NODE_ENV !== 'production' || env.WEB_ORIGIN, {
    message: 'WEB_ORIGIN is required in production',
    path: ['WEB_ORIGIN'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.REVALIDATE_SECRET, {
    message: 'REVALIDATE_SECRET is required in production',
    path: ['REVALIDATE_SECRET'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.CONTACT_API_SECRET, {
    message: 'CONTACT_API_SECRET is required in production',
    path: ['CONTACT_API_SECRET'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.ADMIN_API_SECRET, {
    message: 'ADMIN_API_SECRET is required in production',
    path: ['ADMIN_API_SECRET'],
  })
  .transform((env) => ({
    ...env,
    // URLs are built from it, so any path or trailing slash has to go
    WEB_ORIGIN: new URL(env.WEB_ORIGIN ?? DEV_WEB_ORIGIN).origin,
  }));

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  // a line like `REVALIDATE_SECRET=` arrives as "", not unset, and would fail
  // on its length or format, which hides that the value was never filled in
  const empty = Object.keys(fields.shape).filter((key) => config[key] === '');
  if (empty.length > 0) {
    throw new Error(
      `Invalid environment variables:\n${empty
        .map(
          (key) =>
            `✖ ${key} is empty. Give it a value, or delete the line to leave it unset\n  → at ${key}`,
        )
        .join('\n')}`,
    );
  }

  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
