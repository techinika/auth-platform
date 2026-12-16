const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";
const SPECIAL = "!@#$%^&*";
const ALL = UPPER + LOWER + DIGITS + SPECIAL;

function secureRandomIndex(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

export const generateStrongPassword = () => {
  const length = 16;
  const chars: string[] = [
    UPPER[secureRandomIndex(UPPER.length)],
    LOWER[secureRandomIndex(LOWER.length)],
    DIGITS[secureRandomIndex(DIGITS.length)],
    SPECIAL[secureRandomIndex(SPECIAL.length)],
  ];

  for (let i = chars.length; i < length; i++) {
    chars.push(ALL[secureRandomIndex(ALL.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
};
