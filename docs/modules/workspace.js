// All token glyphs occupy one grid cell. Leave room for the count of hidden PCs.
export function connectionTokens(connected, devices, width) {
  const token = (name, online) => ({ text: (online == null ? '?' : online ? '●' : '○') + name, online });
  const client = token('клиент', connected);
  if (width < client.text.length) return [];
  const tokens = [client];
  let remaining = width - client.text.length;
  for (const [i, device] of devices.entries()) {
    const pc = token('пк' + device.number, connected ? device.online : null);
    const after = devices.length - i - 1;
    const reserve = after ? 2 + String(after).length : 0;
    if (1 + pc.text.length + reserve > remaining) {
      const more = '+' + (after + 1);
      if (more.length + 1 <= remaining) tokens.push({ text: more, online: null });
      break;
    }
    tokens.push(pc);
    remaining -= 1 + pc.text.length;
  }
  return tokens;
}
