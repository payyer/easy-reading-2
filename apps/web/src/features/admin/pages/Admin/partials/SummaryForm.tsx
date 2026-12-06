import {
  AdminForm,
  AdminFieldset,
} from '@/features/admin/components/AdminForm';
import { Select, Textarea } from '@/components/Input';
import { levelSchema, type AdminSummary } from '@easyreading/shared';
import { Button } from '@/components/Button';
import { levelNames } from '@/lib/labels';
import { useWrite } from '@/features/admin/hooks/useWrite';
import { Field } from '@/features/admin/components/Field';
import { Message } from '@/features/admin/components/Message';

export function SummaryForm({
  bookId,
  summary,
}: {
  bookId: string;
  summary?: AdminSummary;
}) {
  const mutation = useWrite();
  return (
    <AdminForm
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        mutation.mutate({
          path: summary
            ? '/summaries/' + summary.id
            : '/books/' + bookId + '/summaries',
          method: summary ? 'PATCH' : 'POST',
          body: summary
            ? { overview: data.get('overview') }
            : { level: data.get('level'), overview: data.get('overview') },
        });
      }}
    >
      <AdminFieldset disabled={mutation.isPending}>
        {!summary && (
          <Field label="Cấp độ">
            <Select name="level">
              {levelSchema.options.map((level) => (
                <option key={level} value={level}>
                  {levelNames[level]}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Tổng quan">
          <Textarea
            className="min-h-24 resize-y"
            name="overview"
            required

            defaultValue={summary?.overview ?? ''}
          />
        </Field>
        <Button type="submit">
          {summary ? 'Lưu overview' : 'Tạo summary'}
        </Button>
      </AdminFieldset>
      <Message error={mutation.error} />
      {mutation.isSuccess && <p role="status">Đã lưu summary.</p>}
    </AdminForm>
  );
}
