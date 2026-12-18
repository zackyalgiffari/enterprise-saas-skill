import { authHeaders } from './auth';

export function MembersPage({ me, members }: { me: { role: string }; members: any[] }) {
  const changeRole = (id: number, role: string) =>
    fetch(`/api/members/${id}/role`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ role }) });
  return (
    <ul>
      {members.map((m) => (
        <li key={m.id}>
          {m.email}
          {me.role === 'admin' && <button onClick={() => changeRole(m.id, 'admin')}>Make admin</button>}
        </li>
      ))}
    </ul>
  );
}
