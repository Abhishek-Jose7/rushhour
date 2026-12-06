export async function GET() {
  let attempts = 0;
  while (attempts < 3) {
    attempts += 1;
    await fetch("https://api.example.test/retry");
  }
  return Response.json({ attempts });
}
