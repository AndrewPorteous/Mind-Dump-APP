// app-emails: sends the two transactional emails that belong to an account.
//   1. welcome / trial start - once per account, on the first load after sign-in
//   2. after payment         - once per purchase, the first time the app sees an active purchase
// Both are guarded by a timestamp column so they can never send twice.
// Secrets: RESEND_API_KEY (set in the project), SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (built in).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RESEND_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const FROM = 'The Alchemist Path <no-reply@thealchemistpath.amtraining.eu>';
const APP = 'https://mentalclarity.amtraining.eu';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function welcomeText(first: string) {
  const hi = first ? `Hi ${first},` : 'Hi,';
  return `${hi}

You're in. Everything in Mental Clarity is unlocked for the next 48 hours.

Start here:

1. Dump it all. Every thought, one per line, no judging.
2. Sort each one. Important? Urgent?
3. Open the Time Matrix and pick the one thing you'll do today.

Open the app: ${APP}

When the 48 hours are up, the app locks until you unlock it for EUR 3.33. That is a one-time payment, not a subscription. Everything you write stays saved, before and after.

Sign in any time with this email address.

The Alchemist Path`;
}

function paidText(first: string) {
  const hi = first ? `Hi ${first},` : 'Hi,';
  return `${hi}

Your payment came through and Mental Clarity is unlocked. That was a one-time payment: no subscription, nothing to cancel.

To get in, sign in with the email address you paid with:
${APP}/signin

If the app still shows the lock screen, press "I already purchased, restore access" and it will check again.

Everything you wrote before is still there.

The Alchemist Path`;
}

async function sendEmail(to: string, subject: string, text: string) {
  if (!RESEND_KEY) throw new Error('no_resend_key');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], subject, text }),
  });
  if (!res.ok) throw new Error(`resend_${res.status}`);
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const auth = req.headers.get('Authorization') ?? '';
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const { data: userData } = await userClient.auth.getUser();
  const user = userData?.user;
  if (!user?.id || !user?.email || !user.email_confirmed_at) {
    return new Response(JSON.stringify({ ok: true, skipped: 'no_confirmed_user' }), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const db = createClient(SUPABASE_URL, SERVICE_KEY);
  const email = user.email.trim().toLowerCase();
  const result: Record<string, unknown> = { ok: true };

  // ---- 1. welcome / trial start -------------------------------------------------
  try {
    const { data: profile } = await db
      .from('profiles')
      .select('id, first_name, welcome_email_sent_at')
      .or(`user_id.eq.${user.id},id.eq.${user.id}`)
      .limit(1)
      .maybeSingle();

    if (profile && !profile.welcome_email_sent_at) {
      const { data: claimed } = await db
        .from('profiles')
        .update({ welcome_email_sent_at: new Date().toISOString() })
        .eq('id', profile.id)
        .is('welcome_email_sent_at', null)
        .select('id');
      if (claimed && claimed.length) {
        try {
          await sendEmail(email, "You're in. 48 hours of Mental Clarity start now", welcomeText(profile.first_name ?? ''));
          result.welcome = 'sent';
        } catch (e) {
          await db.from('profiles').update({ welcome_email_sent_at: null }).eq('id', profile.id);
          result.welcome = `failed:${(e as Error).message}`;
        }
      } else {
        result.welcome = 'already_claimed';
      }
    } else {
      result.welcome = profile ? 'already_sent' : 'no_profile';
    }
  } catch (e) {
    result.welcome = `error:${(e as Error).message}`;
  }

  // ---- 2. after payment ---------------------------------------------------------
  try {
    const { data: ents } = await db
      .from('app_entitlements')
      .select('id, product, post_payment_email_sent_at, revoked_at, expires_at')
      .or(`user_id.eq.${user.id},and(user_id.is.null,email.eq.${email})`);

    const now = Date.now();
    const active = (ents ?? []).filter(
      (e: any) =>
        !e.revoked_at &&
        (!e.expires_at || new Date(e.expires_at).getTime() > now) &&
        e.product !== 'owner_free',
    );

    if (!active.length) {
      result.paid = 'no_purchase';
    } else {
      const pending = active.filter((e: any) => !e.post_payment_email_sent_at);
      if (!pending.length) {
        result.paid = 'already_sent';
      } else {
        const target = pending[0];
        const { data: claimed } = await db
          .from('app_entitlements')
          .update({ post_payment_email_sent_at: new Date().toISOString() })
          .eq('id', target.id)
          .is('post_payment_email_sent_at', null)
          .select('id');
        if (claimed && claimed.length) {
          const { data: profile } = await db
            .from('profiles')
            .select('first_name')
            .or(`user_id.eq.${user.id},id.eq.${user.id}`)
            .limit(1)
            .maybeSingle();
          try {
            await sendEmail(email, "You're unlocked. Sign in with this email", paidText(profile?.first_name ?? ''));
            result.paid = 'sent';
          } catch (e) {
            await db.from('app_entitlements').update({ post_payment_email_sent_at: null }).eq('id', target.id);
            result.paid = `failed:${(e as Error).message}`;
          }
        } else {
          result.paid = 'already_claimed';
        }
      }
    }
  } catch (e) {
    result.paid = `error:${(e as Error).message}`;
  }

  return new Response(JSON.stringify(result), { headers: { ...cors, 'Content-Type': 'application/json' } });
});
