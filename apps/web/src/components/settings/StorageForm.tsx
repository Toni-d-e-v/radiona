'use client';

import { useState } from 'react';
import { testStorageAction, updateStorageAction } from '@/server/settings-actions';
import { Button, Field, FormMessage, Input, Select } from '@/components/ui';
import { ActionForm } from '@/components/ui/ActionForm';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

export function StorageForm({
  driver: savedDriver,
  endpoint,
  region,
  bucket,
  accessKey,
  hasSecret,
}: {
  driver: 'local' | 's3';
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  hasSecret: boolean;
}) {
  const [state, form, pending] = useFormAction(updateStorageAction);
  useRefreshOnSuccess(state);
  const [driver, setDriver] = useState(savedDriver);

  return (
    <div className="flex flex-col gap-6">
      <form {...form} className="flex flex-col gap-4">
        <Field label="Keep files on">
          <Select
            name="driver"
            value={driver}
            onChange={(event) => setDriver(event.target.value === 's3' ? 's3' : 'local')}
          >
            <option value="local">This server’s disk</option>
            <option value="s3">S3 or S3-compatible (MinIO, R2, Spaces…)</option>
          </Select>
        </Field>

        {driver === 's3' ? (
          <>
            <Field label="Endpoint" hint="Leave blank for Amazon S3.">
              <Input
                name="endpoint"
                defaultValue={endpoint}
                placeholder="https://minio.example.com"
                autoComplete="off"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Bucket">
                <Input name="bucket" defaultValue={bucket} required autoComplete="off" />
              </Field>
              <Field label="Region">
                <Input
                  name="region"
                  defaultValue={region}
                  placeholder="us-east-1"
                  autoComplete="off"
                />
              </Field>
            </div>
            <Field label="Access key">
              <Input name="accessKey" defaultValue={accessKey} required autoComplete="off" />
            </Field>
            <Field
              label="Secret key"
              hint={hasSecret ? 'Leave blank to keep the saved one.' : 'Stored encrypted.'}
            >
              <Input
                name="secretKey"
                type="password"
                required={!hasSecret}
                autoComplete="new-password"
              />
            </Field>
          </>
        ) : (
          <>
            {/* Kept, so switching back to S3 later doesn't lose them. */}
            <input type="hidden" name="endpoint" value={endpoint} />
            <input type="hidden" name="region" value={region} />
            <input type="hidden" name="bucket" value={bucket} />
            <input type="hidden" name="accessKey" value={accessKey} />
          </>
        )}

        <p className="text-meta text-ink-muted">
          Files already uploaded stay where they are and keep working. New uploads go to the place
          you choose here.
        </p>
        <FormMessage error={state.error} />
        <div>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
      <ActionForm
        action={testStorageAction}
        className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5"
      >
        <p className="text-meta text-ink-muted">
          Save first, then check that files can be written and read.
        </p>
        <Button type="submit">Test storage</Button>
      </ActionForm>
    </div>
  );
}
