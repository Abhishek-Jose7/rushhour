declare const client: any;

export async function POST(request: Request) {
  const { messages } = await request.json();
  const first = await client.messages.create({ model: "example", messages });
  const second = await client.messages.create({ model: "example", messages });
  return Response.json({ text: first.content[0].text, second });
}
