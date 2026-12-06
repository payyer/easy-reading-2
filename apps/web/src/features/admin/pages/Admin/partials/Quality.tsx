import { paths } from '@/lib/paths';
import { TextLink } from '@/components/TextLink';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Skeleton } from '@/components/Skeleton';
import { levelNames } from '@/lib/labels';
import { adminQualityOptions } from '@/features/admin/api';
import { Message } from '@/features/admin/components/Message';
import { Pager } from '@/features/admin/components/Pager';
export function Quality() {
  const [failing, setFailing] = useState(false);
  const [page, setPage] = useState(1);
  const query = useQuery(adminQualityOptions(page, failing));
  return (
    <>
      <h1>Báo cáo chất lượng</h1>
      <label>
        <input
          type="checkbox"
          checked={failing}
          onChange={(event) => {
            setFailing(event.target.checked);
            setPage(1);
          }}
        />{' '}
        Chỉ nội dung chưa đạt
      </label>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <Message error={query.error} />
      ) : (
        <>
          {!query.data.data.length ? (
            <p>Không có chương phù hợp.</p>
          ) : (
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Sách / chương</th>
                    <th>Cấp độ</th>
                    <th>Điểm dễ đọc</th>
                    <th>Kiểm định</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.data.map((row) => (
                    <tr key={row.id}>
                      <td>
                        {row.bookTitle}
                        <br />
                        <TextLink to={paths.adminChapter(row.id)}>
                          {row.title}
                        </TextLink>
                      </td>
                      <td>{levelNames[row.level]}</td>
                      <td>{row.readabilityScore.toFixed(2)}</td>
                      <td>
                        {row.validation.pass ? 'Đạt' : 'Chưa đạt'}
                        <ul>
                          {row.validation.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager
            page={page}
            pages={query.data.meta.totalPages}
            setPage={setPage}
          />
        </>
      )}
    </>
  );
}
