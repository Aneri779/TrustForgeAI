import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: false,
  },
})
// Load the environment variables
require('dotenv').config();

// Access the variables
const port = process.env.PORT;
const dburl = process.env.MONGO_URI;
const gemini_api_key = process.env.GEMINI_API_KEY;
const groq_api_key = process.env.GROQ_API_KEY;
const smtp_email = process.env.SMTP_EMAIL;
const smtp_password = process.env.SMTP_PASSWORD;


console.log(`Server running on port ${port}`);
console.log(`Database URL: ${dburl}`);
console.log(`Gemini API Key: ${gemini_api_key}`);
console.log(`Groq API Key: ${groq_api_key}`);
console.log(`SMTP Email: ${smtp_email}`);
console.log(`SMTP Password: ${smtp_password}`);