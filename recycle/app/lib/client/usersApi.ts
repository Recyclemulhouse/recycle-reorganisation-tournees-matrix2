// app/lib/client/usersApi.ts
// Utilisable dans des composants "use client" (pas de next/headers ici).

export async function createUserClient(formData: FormData) {
    const payload = {
      name: String(formData.get('name') ?? ''),
      email: String(formData.get('email') ?? ''),
      password: String(formData.get('password') ?? ''),
      role: (formData.get('role') as 'gestionnaire' | 'collecteur') ?? 'collecteur',
    };
  
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  
    if (!res.ok) {
      try {
        const j = await res.json();
        return { error: j?.error ?? `HTTP ${res.status}` };
      } catch {
        return { error: `HTTP ${res.status}` };
      }
    }
    
    return res.json();
  }
  
  export async function updateUserClient(data: {
    id: string;
    name?: string;
    email?: string;
    role?: 'gestionnaire' | 'collecteur';
    password?: string | null;
  }) {
    const res = await fetch('/api/users', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      try { const j = await res.json(); return { error: j?.error ?? `HTTP ${res.status}` }; }
      catch { return { error: `HTTP ${res.status}` }; }
    }
    return res.json();
  }
  
  export async function deleteUserClient(id: string) {
    const res = await fetch(`/api/users?id=${id}`, { method: 'DELETE' });
    if (!res.ok) {
      try { const j = await res.json(); return { error: j?.error ?? `HTTP ${res.status}` }; }
      catch { return { error: `HTTP ${res.status}` }; }
    }
    return res.json();
  }
  
  export async function getAllUsersClient() {
    const res = await fetch('/api/users', { method: 'GET', cache: 'no-store' });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }
  