import { paths } from '@/lib/paths';
import { Input, Select } from '@/components/Input';
import { levelSchema, profilePatchSchema } from '@easyreading/shared';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { levelNames } from '@/lib/labels';
import { sessionGeneration, signOut, useSession } from '@/lib/session';
import { updateProfile } from '@/features/profile/api';
export default function Profile() {
  const navigate = useNavigate();
  const user = useSession((s) => s.user)!;
  const [invalid, setInvalid] = useState('');
  const save = useMutation({
    mutationFn: updateProfile,
    onMutate: () => ({ epoch: sessionGeneration() }),
    onSuccess: (result, _input, { epoch }) => {
      if (epoch === sessionGeneration())
        useSession.setState({ user: result.data });
    },
    networkMode: 'always',
  });
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: () => navigate(paths.home, { replace: true }),
    networkMode: 'always',
  });
  const busy = save.isPending || logout.isPending;
  const message = save.isSuccess ? 'Đã lưu hồ sơ.' : '';
  const error =
    invalid ||
    save.error?.message ||
    (logout.error
      ? `Bạn vẫn đang đăng nhập. ${logout.error.message} Bạn thử đăng xuất lại nhé.`
      : '');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInvalid('');
    save.reset();
    logout.reset();
    const parsed = profilePatchSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    if (!parsed.success) {
      setInvalid(parsed.error.issues.map((i) => i.message).join('. '));
      return;
    }
    save.mutate(parsed.data);
  }
  return (
    <section className="max-w-[65ch]">
      <Badge>Góc đọc sách của bạn</Badge>
      <h1 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
        Hồ sơ của bạn
      </h1>
      <p className="leading-intro mt-0 mb-8">
        Chọn tên hiển thị và trình độ để đọc thoải mái hơn nhé.
      </p>
      <Card tone="sunk">
        <p className="group/eyebrow text-ui font-normal tracking-normal font-pixel-vi leading-6">
          Đã đăng nhập với Google
        </p>
        <p className="mt-2 font-bold wrap-anywhere">{user.email}</p>
        <form
          className="grid mt-7 mb-0 [&_label]:grid gap-5 [&_label]:gap-2"
          onSubmit={submit}
        >
          <label className="font-pixel-vi font-normal tracking-normal text-ui leading-6">
            Tên hiển thị
            <Input
              name="displayName"
              defaultValue={user.displayName}
              maxLength={80}
              required
            />
          </label>
          <label className="font-pixel-vi font-normal tracking-normal text-ui leading-6">
            Trình độ mặc định
            <Select name="preferredLevel" defaultValue={user.preferredLevel}>
              {levelSchema.options.map((l) => (
                <option key={l} value={l}>
                  {levelNames[l]}
                </option>
              ))}
            </Select>
          </label>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Đang lưu…' : 'Lưu hồ sơ'}
          </Button>
          <div className="min-h-7 [&_[role='alert']]:text-danger">
            <p role="status">{message}</p>
            {error && <p role="alert">{error}</p>}
          </div>
        </form>
        <div className="border-t-2 border-t-ink pt-6 grid gap-4">
          <p className="text-base leading-copy">
            Trang đang đọc và tủ sách vẫn được giữ khi bạn đăng xuất.
          </p>
          <Button
            className="justify-self-start"
            disabled={busy}
            onClick={() => {
              setInvalid('');
              if (save.isError) save.reset();
              logout.mutate();
            }}
          >
            Đăng xuất
          </Button>
        </div>
      </Card>
    </section>
  );
}
