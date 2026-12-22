// Six-digit hex only: y-prosemirror appends an alpha channel to these for remote
// selections, which silently breaks with hsl(). Each one has at least 4.5:1
// contrast with the white text used on caret labels and avatars.
const USER_COLORS = [
  '#3346d3',
  '#d1235b',
  '#0b7a75',
  '#7b3fc4',
  '#b0480b',
  '#2c7a34',
  '#a3278f',
  '#3d6480',
] as const;

export function colorForUserId(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length];
}
