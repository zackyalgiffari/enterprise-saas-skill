export async function login(email: string, password: string) {
  const r = await fetch('/api/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  const { token } = await r.json();
  localStorage.setItem('token', token);
}

export function authHeaders() {
  return { Authorization: 'Bearer ' + localStorage.getItem('token') };
}
