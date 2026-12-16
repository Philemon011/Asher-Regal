// Nom de fichier aléatoire. crypto.randomUUID() n'existe qu'en https (ou sur
// localhost) : sur un téléphone en http://192.168…, il est absent.
export function randomName() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
