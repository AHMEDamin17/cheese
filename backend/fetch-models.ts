import { config } from 'dotenv';
config();

async function getModels() {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }
  });
  const data = await res.json();
  if (data.data) {
    const models = data.data.map((m: any) => m.id);
    console.log(models);
  } else {
    console.log('No data:', data);
  }
}
getModels();
