export function mensagemErro(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return `${fallback} ${error.message}`;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message
  ) {
    return `${fallback} ${error.message}`;
  }
  return fallback;
}
