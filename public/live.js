// Keeps a page up to date by asking the server a few times a second whether anything changed.
// Deliberately not a permanent connection: browsers allow only 6 per site, so a few open tabs
// would use them all up and every click or refresh would hang.
const EVERY = 300;

export function follow(onSnapshot, onLost = () => {}) {
  let seen = null;
  const check = async () => {
    try {
      const res = await fetch(`/api/state?rev=${seen ?? ''}`, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
      if (!res.ok) throw new Error(res.status);
      const snapshot = res.status === 204 ? null : await res.json();
      if (snapshot) seen = snapshot.rev;
      onSnapshot(snapshot); // null means connected, nothing new
    } catch (error) {
      onLost(error);
    }
    setTimeout(check, EVERY);
  };
  check();
}
