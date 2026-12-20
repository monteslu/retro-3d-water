// Use the same romdev service and viewer as interactive development.
export function server(session) {
  const base = process.env.ROMDEV_URL;
  if (!base) return null;
  return async (name, args) => {
    const response = await fetch(new URL('/tool/' + name, base), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-romdev-session': session },
      body: JSON.stringify(args),
    });
    const result = await response.json();
    if (!response.ok || result.ok === false || result.error)
      throw Error(result.error || result.log || result.logTail || response.statusText);
    return result;
  };
}
