export interface AccountRecord {
  id: string;
  name: string;
  age: string;
  gender: string;
  height: string;
  weight: string;
  goal: string;
  pinHash: string;
  recoveryWord: string;
  createdAt: string;
  updatedAt: string;
}

const LEGACY_PROFILE_KEY = 'athlete_account_profile';

function sanitizeName(value: string): string {
  return value.trim().toLowerCase();
}

async function fetchJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((data && typeof data === 'object' && 'error' in data ? String(data.error) : 'Request failed'));
  }
  return data as T;
}

export async function saveAccount(account: Omit<AccountRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<AccountRecord> {
  const now = new Date().toISOString();
  const normalized = {
    id: account.id || sanitizeName(account.name),
    name: account.name.trim(),
    age: account.age,
    gender: account.gender,
    height: account.height,
    weight: account.weight,
    goal: account.goal,
    pinHash: account.pinHash,
    recoveryWord: account.recoveryWord.trim().toLowerCase(),
    createdAt: now,
    updatedAt: now,
  } as AccountRecord;

  localStorage.setItem(LEGACY_PROFILE_KEY, JSON.stringify(normalized));
  localStorage.setItem('athlete_name', normalized.name);
  localStorage.setItem('athlete_age', normalized.age);
  localStorage.setItem('athlete_gender', normalized.gender);
  localStorage.setItem('athlete_height', normalized.height);
  localStorage.setItem('athlete_weight', normalized.weight);
  localStorage.setItem('athlete_goal', normalized.goal);
  localStorage.setItem('athlete_pin', normalized.pinHash);
  localStorage.setItem('athlete_recovery_word', normalized.recoveryWord);
  localStorage.setItem('athlete_account_id', normalized.id);

  return fetchJson<AccountRecord>('/api/accounts', {
    method: 'POST',
    body: JSON.stringify(normalized),
  });
}

export async function getAccountByName(name: string): Promise<AccountRecord | null> {
  const normalizedName = sanitizeName(name);

  try {
    const record = await fetchJson<AccountRecord | null>(`/api/accounts/${encodeURIComponent(normalizedName)}`);
    if (record) {
      return record;
    }
  } catch {
    // Fall back to localStorage below.
  }

  const profileRaw = localStorage.getItem(LEGACY_PROFILE_KEY);
  if (profileRaw) {
    try {
      const profile = JSON.parse(profileRaw) as AccountRecord;
      if (sanitizeName(profile.name) === normalizedName) {
        return profile;
      }
    } catch {
      // Ignore invalid JSON and continue.
    }
  }

  const storedName = localStorage.getItem('athlete_name');
  const storedPin = localStorage.getItem('athlete_pin');
  const storedAge = localStorage.getItem('athlete_age') || '';
  const storedGender = localStorage.getItem('athlete_gender') || '';
  const storedHeight = localStorage.getItem('athlete_height') || '';
  const storedWeight = localStorage.getItem('athlete_weight') || '';
  const storedGoal = localStorage.getItem('athlete_goal') || '';
  const storedRecoveryWord = localStorage.getItem('athlete_recovery_word') || '';

  if (storedName && storedPin && sanitizeName(storedName) === normalizedName) {
    return {
      id: sanitizeName(storedName),
      name: storedName,
      age: storedAge,
      gender: storedGender,
      height: storedHeight,
      weight: storedWeight,
      goal: storedGoal,
      pinHash: storedPin,
      recoveryWord: storedRecoveryWord,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  return null;
}

export async function updateAccountPin(name: string, newPinHash: string): Promise<AccountRecord | null> {
  const account = await getAccountByName(name);
  if (!account) return null;

  try {
    return await fetchJson<AccountRecord>(`/api/accounts/${encodeURIComponent(sanitizeName(name))}/pin`, {
      method: 'PUT',
      body: JSON.stringify({ pinHash: newPinHash }),
    });
  } catch {
    return saveAccount({
      id: account.id,
      name: account.name,
      age: account.age,
      gender: account.gender,
      height: account.height,
      weight: account.weight,
      goal: account.goal,
      pinHash: newPinHash,
      recoveryWord: account.recoveryWord,
    });
  }
}
