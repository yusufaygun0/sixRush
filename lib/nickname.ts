const RESERVED_NAMES = new Set([
  "admin",
  "moderator",
  "system",
  "null",
  "undefined",
  "sixrush"
]);

const NICKNAME_PATTERN = /^[A-Za-z0-9_-]+$/;

export type NicknameValidation =
  | {
      ok: true;
      nickname: string;
    }
  | {
      ok: false;
      message: string;
    };

export function validateNickname(input: unknown): NicknameValidation {
  if (typeof input !== "string") {
    return { ok: false, message: "Enter a nickname to roll." };
  }

  const nickname = input.trim();

  if (!nickname) {
    return { ok: false, message: "Enter a nickname to roll." };
  }

  if (nickname.length < 3) {
    return {
      ok: false,
      message: "Nickname must be at least 3 characters."
    };
  }

  if (nickname.length > 18) {
    return {
      ok: false,
      message: "Nickname must be 18 characters or fewer."
    };
  }

  if (!NICKNAME_PATTERN.test(nickname)) {
    return {
      ok: false,
      message:
        "Use only letters, numbers, underscores, and hyphens in your nickname."
    };
  }

  if (RESERVED_NAMES.has(nickname.toLowerCase())) {
    return {
      ok: false,
      message: "That nickname is reserved. Try another one."
    };
  }

  return { ok: true, nickname };
}
