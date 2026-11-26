'use server';

import { revalidatePath } from 'next/cache';
import { getUserById, setUserOrgRole, updateOrganization, updateSmtpSettings } from '@radiona/db';
import {
  brandingSchema,
  canAccess,
  invoiceSettingsSchema,
  organizationSchema,
  smtpSchema,
  userRoleSchema,
} from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { encryptSecret } from '@/lib/crypto';
import { sendEmailOrThrow } from '@/lib/email';
import { getSignedInUser } from '@/lib/session';

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';

function firstError(issues: { message: string }[]): string {
  return issues[0]?.message ?? 'Invalid input';
}

export async function updateOrganizationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getSignedInUser();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = organizationSchema.safeParse({
    name: formData.get('name'),
    defaultCurrency: formData.get('defaultCurrency'),
    defaultRate: formData.get('defaultRate') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can change organization settings.' };
  }
  const { name, defaultCurrency, defaultRate } = parsed.data;
  await updateOrganization(actor.orgId, { name, defaultCurrency, defaultRateCents: defaultRate });
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Organization saved.' };
}

export async function updateBrandingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getSignedInUser();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = brandingSchema.safeParse({
    primaryColor: formData.get('primaryColor') ?? '',
    brandDomain: formData.get('brandDomain') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can change branding.' };
  }
  await updateOrganization(actor.orgId, {
    primaryColor: parsed.data.primaryColor || null,
    brandDomain: parsed.data.brandDomain || null,
  });
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Branding saved.' };
}

/** Your details, footer and defaults for new invoices. */
export async function updateInvoiceSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getSignedInUser();
  if (!actor) return { error: SIGNED_OUT };
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can change invoice settings.' };
  }
  const parsed = invoiceSettingsSchema.safeParse({
    details: formData.get('details') ?? '',
    footer: formData.get('footer') ?? '',
    taxPercent: formData.get('taxPercent') || '0',
    dueDays: formData.get('dueDays') || '14',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  await updateOrganization(actor.orgId, {
    invoiceDetails: parsed.data.details || null,
    invoiceFooter: parsed.data.footer || null,
    invoiceTaxPercent: parsed.data.taxPercent.toFixed(2),
    invoiceDueDays: parsed.data.dueDays,
  });
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Invoice settings saved.' };
}

export async function updateSmtpAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getSignedInUser();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = smtpSchema.safeParse({
    host: formData.get('host') ?? '',
    port: formData.get('port') || '587',
    user: formData.get('user') ?? '',
    password: formData.get('password') ?? '',
    from: formData.get('from') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  if (!canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'write')) {
    return { error: 'Only the owner can change email settings.' };
  }
  const { host, port, user, password, from } = parsed.data;
  await updateSmtpSettings(actor.orgId, {
    smtpHost: host || null,
    smtpPort: port,
    smtpUser: user || null,
    smtpFrom: from || null,
    ...(password ? { smtpPass: encryptSecret(password) } : host && user ? {} : { smtpPass: null }),
  });
  revalidatePath('/settings/smtp');
  return { ok: true, message: 'Email settings saved.' };
}

export async function sendTestEmailAction(_prev: ActionState): Promise<ActionState> {
  const actor = await getSignedInUser();
  if (!actor) return { error: SIGNED_OUT };
  if (!canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'write')) {
    return { error: 'Only the owner can test email settings.' };
  }
  try {
    await sendEmailOrThrow({
      to: actor.email,
      subject: 'radiona test email',
      text: 'Email from radiona is working.',
      html: '<p>Email from radiona is working.</p>',
    });
  } catch (error) {
    return { error: `Couldn’t send: ${error instanceof Error ? error.message : 'unknown error'}` };
  }
  return { ok: true, message: `Test email sent to ${actor.email}.` };
}

export async function setUserRoleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getSignedInUser();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = userRoleSchema.safeParse({
    userId: formData.get('userId'),
    orgRole: formData.get('orgRole'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can change roles.' };
  }
  const user = await getUserById(parsed.data.userId);
  if (!user || user.orgId !== actor.orgId || user.kind !== 'staff') {
    return { error: 'Person not found.' };
  }
  if (user.orgRole === 'owner') return { error: 'The owner’s role can’t be changed.' };
  if (user.id === actor.id) return { error: 'You can’t change your own role.' };
  await setUserOrgRole(user.id, parsed.data.orgRole);
  revalidatePath('/settings/members');
  return { ok: true, message: `${user.name} is now ${parsed.data.orgRole}.` };
}
